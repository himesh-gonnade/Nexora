package com.enterprise.platform.hiring;

import com.enterprise.platform.authentication.dto.CandidateRegisterRequest;
import com.enterprise.platform.authentication.dto.LoginRequest;
import com.enterprise.platform.company.dto.CompanyAdminDtos.InviteCompanyUserRequest;
import com.enterprise.platform.company.dto.CompanyDtos.CreateCompanyRequest;
import com.enterprise.platform.company.dto.CompanyDtos.CreateCompanyAdminRequest;
import com.enterprise.platform.hiring.dto.HiringDtos.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class HiringAtsIntegrationTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper().registerModule(new JavaTimeModule());

    @BeforeEach
    void setUp() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();
    }

    @Test
    void atsSelectionWorkflowCandidateProfileAndResumeUpload() throws Exception {
        String superAdminToken = login("superadmin@nexora.test", "TestSuperAdmin@123!");
        UUID companyId = createCompany(superAdminToken, "AtsCo " + UUID.randomUUID().toString().substring(0, 6));
        String adminEmail = "admin." + UUID.randomUUID().toString().substring(0, 6) + "@atsco.test";
        createCompanyAdmin(superAdminToken, companyId, "Ats Admin", adminEmail, "AdminPass@123!");
        String adminToken = login(adminEmail, "AdminPass@123!");

        String hrEmail = "hr." + UUID.randomUUID().toString().substring(0, 6) + "@atsco.test";
        InviteCompanyUserRequest inviteHr = new InviteCompanyUserRequest();
        inviteHr.setFullName("Clara HR");
        inviteHr.setEmail(hrEmail);
        inviteHr.setPassword("HrPass@123!");
        mockMvc.perform(post("/api/v1/company/users/invite")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inviteHr)))
                .andExpect(status().isCreated());
        String hrToken = login(hrEmail, "HrPass@123!");

        // Create and publish a job
        CreateJobRequest jobReq = new CreateJobRequest();
        jobReq.setTitle("Staff Platform Engineer");
        jobReq.setDescription("Build scalable hiring and platform services");
        jobReq.setLocation("Remote");
        jobReq.setEmploymentType(EmploymentType.FULL_TIME);
        jobReq.setSalaryRange("$160k - $190k");
        jobReq.setApplicationFormFields(List.of(
                ApplicationFormField.builder().key("education").label("Education").type("textarea").required(true).build(),
                ApplicationFormField.builder().key("internships").label("Internships").type("textarea").required(false).build(),
                ApplicationFormField.builder().key("certificates").label("Certificates").type("textarea").required(false).build()
        ));

        MvcResult jobRes = mockMvc.perform(post("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID jobId = UUID.fromString(objectMapper.readTree(jobRes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        mockMvc.perform(put("/api/v1/hiring/jobs/" + jobId + "/status")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        // Candidate 1 registers, updates profile, uploads resume, and applies
        String cand1Email = "cand1." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test";
        String cand1Token = registerCandidate("Alex Candidate", cand1Email, "CandPass@123!");

        CandidateProfileRequest profileReq = new CandidateProfileRequest();
        profileReq.setFullName("Alex M. Candidate");
        profileReq.setPhone("+1-555-0101");
        profileReq.setHeadline("Senior Java & React Engineer");
        profileReq.setSkills("Java, Spring Boot, React, PostgreSQL");
        profileReq.setExperienceYears(6);
        profileReq.setLocation("Austin, TX");
        profileReq.setSummary("6 years building multi-tenant SaaS platforms.");

        mockMvc.perform(put("/api/v1/candidate/profile")
                        .header("Authorization", "Bearer " + cand1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(profileReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullName").value("Alex M. Candidate"))
                .andExpect(jsonPath("$.data.headline").value("Senior Java & React Engineer"));

        byte[] resumeBytes = "%PDF-1.4 Fake Resume Content".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile resumeFile = new MockMultipartFile(
                "file", "alex_resume.pdf", "application/pdf", resumeBytes
        );

        mockMvc.perform(multipart("/api/v1/candidate/profile/resume")
                        .file(resumeFile)
                        .header("Authorization", "Bearer " + cand1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasUploadedResume").value(true))
                .andExpect(jsonPath("$.data.resumeFilename").value("alex_resume.pdf"));

        // Candidate 1 downloads own resume
        MvcResult ownResumeRes = mockMvc.perform(get("/api/v1/candidate/profile/resume")
                        .header("Authorization", "Bearer " + cand1Token))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(ownResumeRes.getResponse().getContentAsByteArray()).isEqualTo(resumeBytes);

        // Candidate 1 tries applying without required 'education' field -> 400 Bad Request
        ApplyJobRequest missingReqField = new ApplyJobRequest();
        missingReqField.setCoverLetter("Missing education");
        mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + cand1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(missingReqField)))
                .andExpect(status().isBadRequest());

        // Candidate 1 applies for the job with required formResponses
        ApplyJobRequest validApply1 = new ApplyJobRequest();
        validApply1.setCoverLetter("I have 6 years of Java and React experience.");
        validApply1.setFormResponses(Map.of(
                "education", "B.Tech Computer Science, 2019",
                "internships", "Backend Intern at CloudTech",
                "certificates", "AWS Solutions Architect"
        ));
        MvcResult apply1Res = mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + cand1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validApply1)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.formResponses.education").value("B.Tech Computer Science, 2019"))
                .andReturn();
        UUID app1Id = UUID.fromString(objectMapper.readTree(apply1Res.getResponse().getContentAsString())
                .path("data").path("id").asText());

        // Candidate 2 registers and applies (will be rejected during screening)
        String cand2Email = "cand2." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test";
        String cand2Token = registerCandidate("Sam Rejected", cand2Email, "CandPass@123!");
        ApplyJobRequest validApply2 = new ApplyJobRequest();
        validApply2.setCoverLetter("Applying for Staff Engineer");
        validApply2.setFormResponses(Map.of("education", "B.Sc IT, 2023"));
        MvcResult apply2Res = mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + cand2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validApply2)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID app2Id = UUID.fromString(objectMapper.readTree(apply2Res.getResponse().getContentAsString())
                .path("data").path("id").asText());

        // HR checks job list: should show applicationCount = 2
        mockMvc.perform(get("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].applicationCount").value(2));

        // HR checks applications: sees candidate details & resume metadata
        mockMvc.perform(get("/api/v1/hiring/applications")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[?(@.id=='" + app1Id + "')].candidateHeadline").value("Senior Java & React Engineer"))
                .andExpect(jsonPath("$.data[?(@.id=='" + app1Id + "')].hasUploadedResume").value(true))
                .andExpect(jsonPath("$.data[?(@.id=='" + app1Id + "')].resumeFilename").value("alex_resume.pdf"));

        // HR downloads candidate 1's resume from ATS
        MvcResult hrResumeRes = mockMvc.perform(get("/api/v1/hiring/applications/" + app1Id + "/resume")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(hrResumeRes.getResponse().getContentAsByteArray()).isEqualTo(resumeBytes);

        // Enforce workflow: cannot schedule interview while still APPLIED
        ScheduleInterviewRequest prematureInt = new ScheduleInterviewRequest();
        prematureInt.setApplicationId(app1Id);
        prematureInt.setTitle("Technical Round 1");
        prematureInt.setInterviewType(InterviewType.TECHNICAL);
        prematureInt.setScheduledAt(Instant.now().plusSeconds(86400));
        mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(prematureInt)))
                .andExpect(status().isBadRequest());

        // Enforce workflow: cannot jump directly from APPLIED to SELECTED
        mockMvc.perform(put("/api/v1/hiring/applications/" + app1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SELECTED\"}"))
                .andExpect(status().isBadRequest());

        // Move Candidate 1: APPLIED -> SCREENING -> INTERVIEW
        mockMvc.perform(put("/api/v1/hiring/applications/" + app1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SCREENING\",\"hrNotes\":\"Strong Java background\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stage").value("SCREENING"));

        mockMvc.perform(put("/api/v1/hiring/applications/" + app1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"INTERVIEW\",\"hrNotes\":\"Passed screening\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stage").value("INTERVIEW"));

        // Reject Candidate 2 during screening: APPLIED -> SCREENING -> REJECTED
        mockMvc.perform(put("/api/v1/hiring/applications/" + app2Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SCREENING\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/hiring/applications/" + app2Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"REJECTED\",\"hrNotes\":\"Insufficient experience\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stage").value("REJECTED"));

        // Now Candidate 1 is in INTERVIEW -> HR can schedule interview and record feedback
        MvcResult intRes = mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(prematureInt)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID interviewId = UUID.fromString(objectMapper.readTree(intRes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        InterviewFeedbackRequest fbReq = new InterviewFeedbackRequest();
        fbReq.setStatus(InterviewStatus.COMPLETED);
        fbReq.setRating(5);
        fbReq.setFeedback("Excellent system design and coding");
        mockMvc.perform(put("/api/v1/hiring/interviews/" + interviewId + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(fbReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rating").value(5));

        // Cannot send offer while still in INTERVIEW
        SendOfferRequest offerReq = new SendOfferRequest();
        offerReq.setApplicationId(app1Id);
        offerReq.setPositionTitle("Staff Platform Engineer");
        offerReq.setSalaryOffered("$175,000");
        offerReq.setStartDate(LocalDate.now().plusDays(14));
        mockMvc.perform(post("/api/v1/hiring/offers")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(offerReq)))
                .andExpect(status().isBadRequest());

        // Move Candidate 1: INTERVIEW -> SELECTED, then send offer
        mockMvc.perform(put("/api/v1/hiring/applications/" + app1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SELECTED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stage").value("SELECTED"));

        mockMvc.perform(post("/api/v1/hiring/offers")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(offerReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING"));
    }

    private String login(String email, String password) throws Exception {
        LoginRequest req = new LoginRequest();
        req.setEmail(email);
        req.setPassword(password);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).path("data").path("accessToken").asText();
    }

    private UUID createCompany(String superAdminToken, String name) throws Exception {
        CreateCompanyRequest req = new CreateCompanyRequest();
        req.setName(name);
        req.setIndustry("Technology");
        MvcResult res = mockMvc.perform(post("/api/v1/companies")
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).path("data").path("id").asText());
    }

    private void createCompanyAdmin(String superAdminToken, UUID companyId, String name, String email, String password) throws Exception {
        CreateCompanyAdminRequest req = new CreateCompanyAdminRequest();
        req.setFullName(name);
        req.setEmail(email);
        req.setPassword(password);
        mockMvc.perform(post("/api/v1/companies/" + companyId + "/admins")
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated());
    }

    private String registerCandidate(String name, String email, String password) throws Exception {
        CandidateRegisterRequest req = new CandidateRegisterRequest();
        req.setFullName(name);
        req.setEmail(email);
        req.setPassword(password);
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register/candidate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode root = objectMapper.readTree(res.getResponse().getContentAsString());
        return root.path("data").path("accessToken").asText();
    }
}
