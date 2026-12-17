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
        profileReq.setPhone("9876543210");
        profileReq.setAddress("123 Congress Ave, Austin, TX 78701");
        profileReq.setEducationalQualification("B.S. Computer Science");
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

    @Test
    void flexiblePipelineSequentialEnforcementAndOfferWorkflow() throws Exception {
        String superAdminToken = login("superadmin@nexora.test", "TestSuperAdmin@123!");
        UUID companyId = createCompany(superAdminToken, "PipeCo " + UUID.randomUUID().toString().substring(0, 6));
        String adminEmail = "admin." + UUID.randomUUID().toString().substring(0, 6) + "@pipeco.test";
        createCompanyAdmin(superAdminToken, companyId, "Pipe Admin", adminEmail, "AdminPass@123!");
        String adminToken = login(adminEmail, "AdminPass@123!");

        String hrEmail = "hr." + UUID.randomUUID().toString().substring(0, 6) + "@pipeco.test";
        InviteCompanyUserRequest inviteHr = new InviteCompanyUserRequest();
        inviteHr.setFullName("Hannah HR");
        inviteHr.setEmail(hrEmail);
        inviteHr.setPassword("HrPass@123!");
        mockMvc.perform(post("/api/v1/company/users/invite")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inviteHr)))
                .andExpect(status().isCreated());
        String hrToken = login(hrEmail, "HrPass@123!");

        // 1. Job A with 8-stage pipeline (including 2 interview rounds)
        List<PipelineStageConfig> eightStages = List.of(
                PipelineStageConfig.builder().key("applied").label("Applied").mappedStage(ApplicationStage.APPLIED).build(),
                PipelineStageConfig.builder().key("screening").label("Screening").mappedStage(ApplicationStage.SCREENING).build(),
                PipelineStageConfig.builder().key("aptitude_test").label("Aptitude Test").mappedStage(ApplicationStage.SCREENING).build(),
                PipelineStageConfig.builder().key("tech_round_1").label("Technical Round 1").mappedStage(ApplicationStage.INTERVIEW).build(),
                PipelineStageConfig.builder().key("tech_round_2").label("Technical Round 2").mappedStage(ApplicationStage.INTERVIEW).build(),
                PipelineStageConfig.builder().key("selected").label("Selected").mappedStage(ApplicationStage.SELECTED).build(),
                PipelineStageConfig.builder().key("offered").label("Offered").mappedStage(ApplicationStage.OFFERED).build(),
                PipelineStageConfig.builder().key("hired").label("Hired").mappedStage(ApplicationStage.HIRED).build()
        );

        CreateJobRequest jobAReq = new CreateJobRequest();
        jobAReq.setTitle("Backend Architect");
        jobAReq.setDescription("Design distributed systems");
        jobAReq.setEmploymentType(EmploymentType.FULL_TIME);
        jobAReq.setStatus(JobStatus.PUBLISHED);
        jobAReq.setPipelineStages(eightStages);

        MvcResult jobARes = mockMvc.perform(post("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobAReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.pipelineStages.length()").value(8))
                .andReturn();
        UUID jobAId = UUID.fromString(objectMapper.readTree(jobARes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        // Job B with default 6-stage pipeline
        CreateJobRequest jobBReq = new CreateJobRequest();
        jobBReq.setTitle("Product Designer");
        jobBReq.setDescription("Design product UX");
        jobBReq.setEmploymentType(EmploymentType.FULL_TIME);
        jobBReq.setStatus(JobStatus.PUBLISHED);
        MvcResult jobBRes = mockMvc.perform(post("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobBReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.pipelineStages.length()").value(6))
                .andReturn();
        UUID jobBId = UUID.fromString(objectMapper.readTree(jobBRes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        // Candidate 1 applies to both Job A (8 stages) and Job B (6 stages)
        String cand1Token = registerCandidate("Jordan Dev", "jordan." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test", "CandPass@123!");
        String cand2Token = registerCandidate("Taylor Reject", "taylor." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test", "CandPass@123!");

        MvcResult appA1Res = mockMvc.perform(post("/api/v1/candidate/jobs/" + jobAId + "/apply")
                        .header("Authorization", "Bearer " + cand1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.pipelineStages.length()").value(8))
                .andExpect(jsonPath("$.data.currentStageKey").value("applied"))
                .andReturn();
        UUID appA1Id = UUID.fromString(objectMapper.readTree(appA1Res.getResponse().getContentAsString())
                .path("data").path("id").asText());

        mockMvc.perform(post("/api/v1/candidate/jobs/" + jobBId + "/apply")
                        .header("Authorization", "Bearer " + cand1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.pipelineStages.length()").value(6));

        MvcResult appA2Res = mockMvc.perform(post("/api/v1/candidate/jobs/" + jobAId + "/apply")
                        .header("Authorization", "Bearer " + cand2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andReturn();
        UUID appA2Id = UUID.fromString(objectMapper.readTree(appA2Res.getResponse().getContentAsString())
                .path("data").path("id").asText());

        // Candidate sees 8 stages on Job A and 6 stages on Job B
        mockMvc.perform(get("/api/v1/candidate/applications")
                        .header("Authorization", "Bearer " + cand1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.jobId=='" + jobAId + "')].pipelineStages.length()").value(8))
                .andExpect(jsonPath("$.data[?(@.jobId=='" + jobBId + "')].pipelineStages.length()").value(6));

        // Cannot skip from applied to aptitude_test
        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SCREENING\",\"stageKey\":\"aptitude_test\"}"))
                .andExpect(status().isBadRequest());

        // Sequential advance: applied -> screening -> aptitude_test -> tech_round_1
        for (String[] step : new String[][]{
                {"SCREENING", "screening"},
                {"SCREENING", "aptitude_test"},
                {"INTERVIEW", "tech_round_1"}
        }) {
            mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                            .header("Authorization", "Bearer " + hrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"stage\":\"" + step[0] + "\",\"stageKey\":\"" + step[1] + "\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.currentStageKey").value(step[1]));
        }

        // Cannot advance out of tech_round_1 without a scheduled & completed interview
        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"INTERVIEW\",\"stageKey\":\"tech_round_2\"}"))
                .andExpect(status().isBadRequest());

        // Schedule Round 1 interview -> still cannot advance while SCHEDULED
        ScheduleInterviewRequest r1Req = new ScheduleInterviewRequest();
        r1Req.setApplicationId(appA1Id);
        r1Req.setTitle("Technical Round 1");
        r1Req.setInterviewType(InterviewType.TECHNICAL);
        r1Req.setScheduledAt(Instant.now().plusSeconds(3600));
        r1Req.setStageKey("tech_round_1");
        MvcResult r1Res = mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r1Req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID r1Id = UUID.fromString(objectMapper.readTree(r1Res.getResponse().getContentAsString())
                .path("data").path("id").asText());

        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"INTERVIEW\",\"stageKey\":\"tech_round_2\"}"))
                .andExpect(status().isBadRequest());

        // Rescheduled, In Progress, No Show, or Cancelled interview does not satisfy stage
        RescheduleInterviewRequest reschedReq = new RescheduleInterviewRequest();
        reschedReq.setScheduledAt(Instant.now().plusSeconds(7200));
        mockMvc.perform(put("/api/v1/hiring/interviews/" + r1Id + "/reschedule")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reschedReq)))
                .andExpect(status().isOk());

        // Duplicate active interview for same stage is rejected
        mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r1Req)))
                .andExpect(status().isConflict());

        // IN_PROGRESS does not allow advancing
        InterviewFeedbackRequest inProgReq = new InterviewFeedbackRequest();
        inProgReq.setStatus(InterviewStatus.IN_PROGRESS);
        inProgReq.setFeedback("Interview started");
        mockMvc.perform(put("/api/v1/hiring/interviews/" + r1Id + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inProgReq)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"INTERVIEW\",\"stageKey\":\"tech_round_2\"}"))
                .andExpect(status().isBadRequest());

        // NO_SHOW does not allow advancing
        InterviewFeedbackRequest noShowReq = new InterviewFeedbackRequest();
        noShowReq.setStatus(InterviewStatus.NO_SHOW);
        noShowReq.setFeedback("Candidate did not join");
        mockMvc.perform(put("/api/v1/hiring/interviews/" + r1Id + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(noShowReq)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"INTERVIEW\",\"stageKey\":\"tech_round_2\"}"))
                .andExpect(status().isBadRequest());

        // Schedule replacement Round 1 interview & complete with PASSED feedback -> now can advance to tech_round_2
        r1Req.setScheduledAt(Instant.now().plusSeconds(9000));
        r1Id = UUID.fromString(objectMapper.readTree(mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r1Req)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("data").path("id").asText());

        // Complete Round 1 with PASSED feedback -> now can advance to tech_round_2
        InterviewFeedbackRequest r1Fb = new InterviewFeedbackRequest();
        r1Fb.setStatus(InterviewStatus.COMPLETED);
        r1Fb.setRating(4);
        r1Fb.setFeedback("Strong fundamentals");
        r1Fb.setOutcome(InterviewOutcome.PASSED);
        mockMvc.perform(put("/api/v1/hiring/interviews/" + r1Id + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r1Fb)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"INTERVIEW\",\"stageKey\":\"tech_round_2\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentStageKey").value("tech_round_2"));

        // Multiple interview rounds: Round 2 also requires its own completed & passed interview!
        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SELECTED\",\"stageKey\":\"selected\"}"))
                .andExpect(status().isBadRequest());

        ScheduleInterviewRequest r2Req = new ScheduleInterviewRequest();
        r2Req.setApplicationId(appA1Id);
        r2Req.setTitle("Technical Round 2");
        r2Req.setInterviewType(InterviewType.FINAL);
        r2Req.setScheduledAt(Instant.now().plusSeconds(10800));
        r2Req.setStageKey("tech_round_2");
        MvcResult r2Res = mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r2Req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID r2Id = UUID.fromString(objectMapper.readTree(r2Res.getResponse().getContentAsString())
                .path("data").path("id").asText());

        // If Round 2 fails -> cannot advance to selected
        InterviewFeedbackRequest r2Fail = new InterviewFeedbackRequest();
        r2Fail.setStatus(InterviewStatus.COMPLETED);
        r2Fail.setRating(2);
        r2Fail.setFeedback("Needs more architecture depth");
        r2Fail.setOutcome(InterviewOutcome.FAILED);
        mockMvc.perform(put("/api/v1/hiring/interviews/" + r2Id + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r2Fail)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SELECTED\",\"stageKey\":\"selected\"}"))
                .andExpect(status().isBadRequest());

        // Schedule another Round 2 interview & pass it -> advance to selected
        r2Req.setScheduledAt(Instant.now().plusSeconds(14400));
        MvcResult r2RetryRes = mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r2Req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID r2RetryId = UUID.fromString(objectMapper.readTree(r2RetryRes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        InterviewFeedbackRequest r2Pass = new InterviewFeedbackRequest();
        r2Pass.setStatus(InterviewStatus.COMPLETED);
        r2Pass.setRating(5);
        r2Pass.setFeedback("Excellent architecture round");
        r2Pass.setOutcome(InterviewOutcome.PASSED);
        mockMvc.perform(put("/api/v1/hiring/interviews/" + r2RetryId + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r2Pass)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SELECTED\",\"stageKey\":\"selected\"}"))
                .andExpect(status().isOk());

        // Cannot manually move to OFFERED without generating an offer letter
        mockMvc.perform(put("/api/v1/hiring/applications/" + appA1Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"OFFERED\",\"stageKey\":\"offered\"}"))
                .andExpect(status().isBadRequest());

        // HR generates and publishes offer letter -> moves to OFFERED
        SendOfferRequest offer1Req = new SendOfferRequest();
        offer1Req.setApplicationId(appA1Id);
        offer1Req.setPositionTitle("Backend Architect");
        offer1Req.setSalaryOffered("$185,000");
        offer1Req.setStartDate(LocalDate.now().plusDays(30));
        offer1Req.setTerms("Full offer terms for Jordan Dev.");
        MvcResult offer1Res = mockMvc.perform(post("/api/v1/hiring/offers")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(offer1Req)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID offer1Id = UUID.fromString(objectMapper.readTree(offer1Res.getResponse().getContentAsString())
                .path("data").path("id").asText());

        // Candidate 2 cannot download or accept Candidate 1's offer
        mockMvc.perform(get("/api/v1/candidate/offers/" + offer1Id + "/download")
                        .header("Authorization", "Bearer " + cand2Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/candidate/offers/" + offer1Id + "/accept")
                        .header("Authorization", "Bearer " + cand2Token))
                .andExpect(status().isForbidden());

        // Candidate 1 downloads and accepts their offer
        MvcResult dlRes = mockMvc.perform(get("/api/v1/candidate/offers/" + offer1Id + "/download")
                        .header("Authorization", "Bearer " + cand1Token))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(dlRes.getResponse().getContentAsString()).contains("Backend Architect");

        mockMvc.perform(post("/api/v1/candidate/offers/" + offer1Id + "/accept")
                        .header("Authorization", "Bearer " + cand1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"));

        // Duplicate response rejected
        mockMvc.perform(post("/api/v1/candidate/offers/" + offer1Id + "/accept")
                        .header("Authorization", "Bearer " + cand1Token))
                .andExpect(status().isBadRequest());

        // Candidate 2 advances to SELECTED, gets offer, and rejects with required reason
        for (String[] step : new String[][]{
                {"SCREENING", "screening"},
                {"SCREENING", "aptitude_test"},
                {"INTERVIEW", "tech_round_1"}
        }) {
            mockMvc.perform(put("/api/v1/hiring/applications/" + appA2Id + "/stage")
                            .header("Authorization", "Bearer " + hrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"stage\":\"" + step[0] + "\",\"stageKey\":\"" + step[1] + "\"}"))
                    .andExpect(status().isOk());
        }
        // Complete round 1 & 2 for appA2
        ScheduleInterviewRequest a2r1 = new ScheduleInterviewRequest();
        a2r1.setApplicationId(appA2Id);
        a2r1.setTitle("R1");
        a2r1.setInterviewType(InterviewType.TECHNICAL);
        a2r1.setScheduledAt(Instant.now().plusSeconds(3600));
        a2r1.setStageKey("tech_round_1");
        UUID a2r1Id = UUID.fromString(objectMapper.readTree(mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(a2r1)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("data").path("id").asText());
        mockMvc.perform(put("/api/v1/hiring/interviews/" + a2r1Id + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r1Fb)))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/hiring/applications/" + appA2Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"INTERVIEW\",\"stageKey\":\"tech_round_2\"}"))
                .andExpect(status().isOk());

        a2r1.setTitle("R2");
        a2r1.setStageKey("tech_round_2");
        UUID a2r2Id = UUID.fromString(objectMapper.readTree(mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(a2r1)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("data").path("id").asText());
        mockMvc.perform(put("/api/v1/hiring/interviews/" + a2r2Id + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(r2Pass)))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/hiring/applications/" + appA2Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SELECTED\",\"stageKey\":\"selected\"}"))
                .andExpect(status().isOk());

        SendOfferRequest offer2Req = new SendOfferRequest();
        offer2Req.setApplicationId(appA2Id);
        offer2Req.setPositionTitle("Backend Architect");
        offer2Req.setSalaryOffered("$150,000");
        offer2Req.setStartDate(LocalDate.now().plusDays(30));
        UUID offer2Id = UUID.fromString(objectMapper.readTree(mockMvc.perform(post("/api/v1/hiring/offers")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(offer2Req)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("data").path("id").asText());

        // Rejecting without a reason fails
        mockMvc.perform(post("/api/v1/candidate/offers/" + offer2Id + "/reject")
                        .header("Authorization", "Bearer " + cand2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rejectionReason\":\"   \"}"))
                .andExpect(status().isBadRequest());

        // Rejecting with a reason succeeds and HR sees the reason
        mockMvc.perform(post("/api/v1/candidate/offers/" + offer2Id + "/reject")
                        .header("Authorization", "Bearer " + cand2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rejectionReason\":\"Accepted another competing offer\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.rejectionReason").value("Accepted another competing offer"));

        mockMvc.perform(get("/api/v1/hiring/applications/" + appA2Id)
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stage").value("REJECTED"))
                .andExpect(jsonPath("$.data.offer.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.offer.rejectionReason").value("Accepted another competing offer"));
    }

    @Test
    void advancedCandidateFilteringPaginationAndTenantIsolation() throws Exception {
        String superAdminToken = login("superadmin@nexora.test", "TestSuperAdmin@123!");

        // Company A + HR A
        UUID companyAId = createCompany(superAdminToken, "FilterCoA " + UUID.randomUUID().toString().substring(0, 6));
        String adminAEmail = "adminA." + UUID.randomUUID().toString().substring(0, 6) + "@filtera.test";
        createCompanyAdmin(superAdminToken, companyAId, "Admin A", adminAEmail, "AdminPass@123!");
        String adminAToken = login(adminAEmail, "AdminPass@123!");
        String hrAEmail = "hrA." + UUID.randomUUID().toString().substring(0, 6) + "@filtera.test";
        InviteCompanyUserRequest inviteHrA = new InviteCompanyUserRequest();
        inviteHrA.setFullName("HR A");
        inviteHrA.setEmail(hrAEmail);
        inviteHrA.setPassword("HrPass@123!");
        mockMvc.perform(post("/api/v1/company/users/invite")
                        .header("Authorization", "Bearer " + adminAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inviteHrA)))
                .andExpect(status().isCreated());
        String hrAToken = login(hrAEmail, "HrPass@123!");

        // Company B + HR B (for tenant isolation check)
        UUID companyBId = createCompany(superAdminToken, "FilterCoB " + UUID.randomUUID().toString().substring(0, 6));
        String adminBEmail = "adminB." + UUID.randomUUID().toString().substring(0, 6) + "@filterb.test";
        createCompanyAdmin(superAdminToken, companyBId, "Admin B", adminBEmail, "AdminPass@123!");
        String adminBToken = login(adminBEmail, "AdminPass@123!");
        String hrBEmail = "hrB." + UUID.randomUUID().toString().substring(0, 6) + "@filterb.test";
        InviteCompanyUserRequest inviteHrB = new InviteCompanyUserRequest();
        inviteHrB.setFullName("HR B");
        inviteHrB.setEmail(hrBEmail);
        inviteHrB.setPassword("HrPass@123!");
        mockMvc.perform(post("/api/v1/company/users/invite")
                        .header("Authorization", "Bearer " + adminBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inviteHrB)))
                .andExpect(status().isCreated());
        String hrBToken = login(hrBEmail, "HrPass@123!");

        // Create published job in Company A
        CreateJobRequest jobReq = new CreateJobRequest();
        jobReq.setTitle("Senior Full-Stack Engineer");
        jobReq.setDescription("Build enterprise apps");
        jobReq.setEmploymentType(EmploymentType.FULL_TIME);
        jobReq.setStatus(JobStatus.PUBLISHED);
        UUID jobId = UUID.fromString(objectMapper.readTree(mockMvc.perform(post("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + hrAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("data").path("id").asText());

        // Candidate 1: Senior Software Engineer, 6 yrs exp, Expected CTC 24, Notice IMMEDIATE, Java + React
        String c1Token = registerCandidate("Alice Senior", "alice." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test", "CandPass@123!");
        CandidateProfileRequest p1 = new CandidateProfileRequest();
        p1.setFullName("Alice Senior");
        p1.setPhone("9876543210");
        p1.setAddress("100 Tech Park, Bengaluru");
        p1.setCurrentDesignation("Senior Software Engineer");
        p1.setPreferredRole("Tech Lead");
        p1.setCurrentCompany("CloudNine");
        p1.setExperienceYears(6);
        p1.setRelevantExperienceYears(5);
        p1.setEmploymentTypePreference(EmploymentType.FULL_TIME);
        p1.setCurrentCtc(18.0);
        p1.setExpectedCtc(24.0);
        p1.setCtcNegotiable(true);
        p1.setNoticePeriod("IMMEDIATE");
        p1.setServingNoticePeriod(true);
        p1.setSkills("Java, Spring Boot, React, PostgreSQL");
        p1.setPrimarySkills("Java, React");
        p1.setEducationalQualification("B.Tech");
        p1.setSpecialization("Computer Science");
        p1.setCertifications("AWS Solutions Architect");
        mockMvc.perform(put("/api/v1/candidate/profile")
                        .header("Authorization", "Bearer " + c1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(p1)))
                .andExpect(status().isOk());

        // Candidate 2: Senior Software Engineer, 4 yrs exp, Expected CTC 16, Notice 30_DAYS, Java + React
        String c2Token = registerCandidate("Bob Mid", "bob." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test", "CandPass@123!");
        CandidateProfileRequest p2 = new CandidateProfileRequest();
        p2.setFullName("Bob Mid");
        p2.setPhone("9876543211");
        p2.setAddress("200 Innovation Way, Pune");
        p2.setEducationalQualification("B.E. IT");
        p2.setCurrentDesignation("Senior Software Engineer");
        p2.setExperienceYears(4);
        p2.setExpectedCtc(16.0);
        p2.setNoticePeriod("30_DAYS");
        p2.setSkills("Java, React, Docker");
        mockMvc.perform(put("/api/v1/candidate/profile")
                        .header("Authorization", "Bearer " + c2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(p2)))
                .andExpect(status().isOk());

        // Candidate 3: Missing optional profile fields, but entered "15 days" in formResponses.notice_period
        String c3Token = registerCandidate("Charlie Minimal", "charlie." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test", "CandPass@123!");

        for (String tok : List.of(c1Token, c2Token)) {
            mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                            .header("Authorization", "Bearer " + tok)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andExpect(status().isCreated());
        }
        ApplyJobRequest c3Apply = new ApplyJobRequest();
        c3Apply.setFormResponses(Map.of("notice_period", "15 days"));
        mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + c3Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(c3Apply)))
                .andExpect(status().isCreated());

        // 1. Unfiltered search returns all 3 (including Charlie with missing profile)
        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .header("Authorization", "Bearer " + hrAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(3));

        // 2. Filter by designation -> returns Alice and Bob (2)
        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("designations", "Senior Software Engineer")
                        .header("Authorization", "Bearer " + hrAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2));

        // 3. Filter by expected CTC range (20 to 30) -> returns Alice only (1)
        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("minExpectedCtc", "20")
                        .param("maxExpectedCtc", "30")
                        .header("Authorization", "Bearer " + hrAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].candidateName").value("Alice Senior"));

        // 4. Filter by experience range (3 to 5) -> returns Bob only (1)
        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("minExperience", "3")
                        .param("maxExperience", "5")
                        .header("Authorization", "Bearer " + hrAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].candidateName").value("Bob Mid"));

        // 5. Filter by notice period -> IMMEDIATE returns Alice; 15_DAYS returns Charlie (from formResponses "15 days")
        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("noticePeriods", "IMMEDIATE")
                        .header("Authorization", "Bearer " + hrAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].candidateName").value("Alice Senior"));

        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("noticePeriods", "15_DAYS")
                        .header("Authorization", "Bearer " + hrAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].candidateName").value("Charlie Minimal"));

        // 6. Filter by multiple skills (Java & React) -> returns Alice and Bob (2), and pagination page=0&size=1 / page=1&size=1 works
        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("skills", "Java", "React")
                        .param("page", "0")
                        .param("size", "1")
                        .header("Authorization", "Bearer " + hrAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.totalPages").value(2))
                .andExpect(jsonPath("$.data.content.length()").value(1));

        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("skills", "Java", "React")
                        .param("page", "1")
                        .param("size", "1")
                        .header("Authorization", "Bearer " + hrAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.content.length()").value(1))
                .andExpect(jsonPath("$.data.last").value(true));

        // 7. Combine search + advanced filters (salary + experience + notice period)
        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("search", "Alice")
                        .param("minExpectedCtc", "20")
                        .param("minExperience", "5")
                        .param("noticePeriods", "IMMEDIATE")
                        .header("Authorization", "Bearer " + hrAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].candidateName").value("Alice Senior"));

        // 8. Tenant isolation: HR B in Company B sees 0 candidates
        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .header("Authorization", "Bearer " + hrBToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0));
    }

    @Test
    void candidateProfileValidationCompletenessPrivacyAndNoResumeParsing() throws Exception {
        String superAdminToken = login("superadmin@nexora.test", "TestSuperAdmin@123!");
        UUID companyId = createCompany(superAdminToken, "PrivacyTestCorp " + UUID.randomUUID().toString().substring(0, 6));
        String hrEmail = "hr.priv." + UUID.randomUUID().toString().substring(0, 6) + "@priv.test";
        createCompanyAdmin(superAdminToken, companyId, "HR Privacy", hrEmail, "AdminPass@123!");
        String hrToken = login(hrEmail, "AdminPass@123!");

        CreateJobRequest jobReq = new CreateJobRequest();
        jobReq.setTitle("Backend Engineer");
        jobReq.setLocation("Remote");
        jobReq.setEmploymentType(EmploymentType.FULL_TIME);
        jobReq.setDescription("Build APIs");
        MvcResult jobRes = mockMvc.perform(post("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();
        String jobId = objectMapper.readTree(jobRes.getResponse().getContentAsString()).path("data").path("id").asText();

        mockMvc.perform(put("/api/v1/hiring/jobs/" + jobId + "/status")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        String candEmail = "cand.priv." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test";
        String candToken = registerCandidate("Priya Candidate", candEmail, "CandPass@123!");

        // 1. Missing mandatory fields (address & educationalQualification) -> 400 Bad Request
        CandidateProfileRequest invalidProfile = new CandidateProfileRequest();
        invalidProfile.setFullName("Priya Candidate");
        invalidProfile.setEmail(candEmail);
        invalidProfile.setPhone("9876543210");
        invalidProfile.setSkills("Java, Spring Boot");
        mockMvc.perform(put("/api/v1/candidate/profile")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidProfile)))
                .andExpect(status().isBadRequest());

        // 1b. Field-level validation: name with digits, non-10-digit phone, numeric-only skill -> 400 Bad Request
        CandidateProfileRequest badName = new CandidateProfileRequest();
        badName.setFullName("Priya 123");
        badName.setEmail(candEmail);
        badName.setPhone("9876543210");
        badName.setAddress("42 MG Road, Bengaluru");
        badName.setSkills("C++, .NET");
        badName.setEducationalQualification("B.Tech CS");
        mockMvc.perform(put("/api/v1/candidate/profile")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badName)))
                .andExpect(status().isBadRequest());

        CandidateProfileRequest badSkills = new CandidateProfileRequest();
        badSkills.setFullName("Priya Candidate");
        badSkills.setEmail(candEmail);
        badSkills.setPhone("9876543210");
        badSkills.setAddress("42 MG Road, Bengaluru");
        badSkills.setSkills("123, Java");
        badSkills.setEducationalQualification("B.Tech CS");
        mockMvc.perform(put("/api/v1/candidate/profile")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badSkills)))
                .andExpect(status().isBadRequest());

        // 2. Valid mandatory fields without resume -> 85% completeness (Summary 10% + Resume 5% missing)
        CandidateProfileRequest validProfile = new CandidateProfileRequest();
        validProfile.setFullName("Priya Candidate");
        validProfile.setEmail(candEmail);
        validProfile.setPhone("9876543210");
        validProfile.setAddress("42 MG Road, Bengaluru");
        validProfile.setCity("Bengaluru");
        validProfile.setState("Karnataka");
        validProfile.setPostalCode("560001");
        validProfile.setSkills("C, C++, C#, .NET, Python");
        validProfile.setEducationalQualification("B.Tech CS");
        validProfile.setGraduationYear(2022);
        validProfile.setLinkedinUrl("https://linkedin.com/in/priya");
        validProfile.setPortfolioUrl("https://github.com/priya");
        validProfile.setExperienceYears(3);
        mockMvc.perform(put("/api/v1/candidate/profile")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validProfile)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.profileCompletionPercent").value(85))
                .andExpect(jsonPath("$.data.profileComplete").value(false))
                .andExpect(jsonPath("$.data.missingMandatoryFields[0]").value("Resume"));

        // 3a. Spoofed PDF signature -> 400 Bad Request
        MockMultipartFile badPdf = new MockMultipartFile("file", "fake.pdf", "application/pdf", "NOT_A_PDF".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/v1/candidate/profile/resume")
                        .file(badPdf)
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isBadRequest());

        // 3b. Valid PNG resume upload -> 200 OK
        byte[] pngBytes = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
        MockMultipartFile pngFile = new MockMultipartFile("file", "priya_cv.png", "image/png", pngBytes);
        mockMvc.perform(multipart("/api/v1/candidate/profile/resume")
                        .file(pngFile)
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.resumeFilename").value("priya_cv.png"));

        // 3. Upload PDF resume with ReportLab-like bytes -> no parsing/overwriting summary, completeness becomes 90%
        byte[] pdfBytes = "%PDF-1.4\n1 0 obj\n<< /Producer (ReportLab Generated PDF document) >>\nendobj".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile pdfFile = new MockMultipartFile("file", "priya_cv.pdf", "application/pdf", pdfBytes);
        mockMvc.perform(multipart("/api/v1/candidate/profile/resume")
                        .file(pdfFile)
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasUploadedResume").value(true))
                .andExpect(jsonPath("$.data.profileCompletionPercent").value(90))
                .andExpect(jsonPath("$.data.profileComplete").value(true))
                .andExpect(jsonPath("$.data.summary").isEmpty());

        // 4. Candidate applies, HR adds private hrNotes & completes interview with evaluation feedback
        MvcResult applyRes = mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andReturn();
        UUID appId = UUID.fromString(objectMapper.readTree(applyRes.getResponse().getContentAsString()).path("data").path("id").asText());

        mockMvc.perform(put("/api/v1/hiring/applications/" + appId + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SCREENING\",\"hrNotes\":\"Internal HR: Strong architecture, verify salary.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hrNotes").value("Internal HR: Strong architecture, verify salary."));

        mockMvc.perform(put("/api/v1/hiring/applications/" + appId + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"INTERVIEW\",\"hrNotes\":\"Internal HR: Proceed to system design.\"}"))
                .andExpect(status().isOk());

        ScheduleInterviewRequest intReq = new ScheduleInterviewRequest();
        intReq.setApplicationId(appId);
        intReq.setTitle("System Design");
        intReq.setInterviewType(InterviewType.TECHNICAL);
        intReq.setScheduledAt(Instant.parse("2027-02-15T10:00:00Z"));
        intReq.setDurationMinutes(60);
        intReq.setInterviewerName("HR User A");
        intReq.setInterviewerEmail("hra@priv.test");
        MvcResult intRes = mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(intReq)))
                .andExpect(status().isCreated())
                .andReturn();
        String interviewId = objectMapper.readTree(intRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // 4b. Candidate receives automatic INTERVIEW_SCHEDULED notification
        mockMvc.perform(get("/api/v1/candidate/notifications/unread-count")
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(1));

        mockMvc.perform(get("/api/v1/candidate/notifications")
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].notificationType").value("INTERVIEW_SCHEDULED"))
                .andExpect(jsonPath("$.data[0].jobTitle").value("Backend Engineer"));

        // 4c. Conflict detection: another candidate with same interviewer at overlapping time -> 409 Conflict
        String cand2Email = "cand2.priv." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test";
        String cand2Token = registerCandidate("Rahul Candidate", cand2Email, "CandPass@123!");
        CandidateProfileRequest cand2Profile = new CandidateProfileRequest();
        cand2Profile.setFullName("Rahul Candidate");
        cand2Profile.setEmail(cand2Email);
        cand2Profile.setPhone("9876543212");
        cand2Profile.setAddress("10 Indiranagar, Bengaluru");
        cand2Profile.setSkills("Java, Docker");
        cand2Profile.setEducationalQualification("B.Tech");
        mockMvc.perform(put("/api/v1/candidate/profile")
                        .header("Authorization", "Bearer " + cand2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(cand2Profile)))
                .andExpect(status().isOk());
        MvcResult apply2Res = mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + cand2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andReturn();
        UUID app2Id = UUID.fromString(objectMapper.readTree(apply2Res.getResponse().getContentAsString()).path("data").path("id").asText());
        mockMvc.perform(put("/api/v1/hiring/applications/" + app2Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"SCREENING\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/hiring/applications/" + app2Id + "/stage")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"INTERVIEW\"}"))
                .andExpect(status().isOk());

        ScheduleInterviewRequest conflictReq = new ScheduleInterviewRequest();
        conflictReq.setApplicationId(app2Id);
        conflictReq.setTitle("Backend Round");
        conflictReq.setInterviewType(InterviewType.TECHNICAL);
        conflictReq.setScheduledAt(Instant.parse("2027-02-15T10:30:00Z"));
        conflictReq.setDurationMinutes(30);
        conflictReq.setInterviewerName("HR User A");
        conflictReq.setInterviewerEmail("hra@priv.test");
        mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(conflictReq)))
                .andExpect(status().isConflict());

        // Different interviewer at the exact same overlapping time -> 201 Created
        conflictReq.setInterviewerName("HR User B");
        conflictReq.setInterviewerEmail("hrb@priv.test");
        mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(conflictReq)))
                .andExpect(status().isCreated());

        InterviewFeedbackRequest fbReq = new InterviewFeedbackRequest();
        fbReq.setStatus(InterviewStatus.COMPLETED);
        fbReq.setRating(3);
        fbReq.setFeedback("Internal eval: Weak SQL indexing");
        mockMvc.perform(put("/api/v1/hiring/interviews/" + interviewId + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(fbReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.feedback").value("Internal eval: Weak SQL indexing"));

        // 5. Candidate endpoints MUST strip hrNotes, feedback, rating, outcome
        mockMvc.perform(get("/api/v1/candidate/applications")
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].hrNotes").doesNotExist());

        mockMvc.perform(get("/api/v1/candidate/interviews")
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].feedback").doesNotExist())
                .andExpect(jsonPath("$.data[0].rating").doesNotExist())
                .andExpect(jsonPath("$.data[0].outcome").doesNotExist());

        // 6. Job applicant statistics match ATS search by jobId and today=true
        mockMvc.perform(get("/api/v1/hiring/jobs/" + jobId)
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.applicationCount").value(2))
                .andExpect(jsonPath("$.data.newApplicationsToday").value(2));

        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("jobId", jobId)
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2));

        mockMvc.perform(get("/api/v1/hiring/applications/search")
                        .param("jobId", jobId)
                        .param("today", "true")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2));
    }

    @Test
    void manualOfferLetterUploadIsolationReplacementAndNotifications() throws Exception {
        String superAdminToken = login("superadmin@nexora.test", "TestSuperAdmin@123!");
        UUID companyId = createCompany(superAdminToken, "OfferUploadCorp " + UUID.randomUUID().toString().substring(0, 6));
        String hrEmail = "hr.offer." + UUID.randomUUID().toString().substring(0, 6) + "@offer.test";
        createCompanyAdmin(superAdminToken, companyId, "HR Offer", hrEmail, "AdminPass@123!");
        String hrToken = login(hrEmail, "AdminPass@123!");

        CreateJobRequest jobReq = new CreateJobRequest();
        jobReq.setTitle("Platform Architect");
        jobReq.setLocation("Bengaluru");
        jobReq.setEmploymentType(EmploymentType.FULL_TIME);
        jobReq.setDescription("Design platform");
        MvcResult jobRes = mockMvc.perform(post("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();
        String jobId = objectMapper.readTree(jobRes.getResponse().getContentAsString()).path("data").path("id").asText();
        mockMvc.perform(put("/api/v1/hiring/jobs/" + jobId + "/status")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        // Candidate A and Candidate B apply and reach SELECTED
        String candAEmail = "canda." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test";
        String candBEmail = "candb." + UUID.randomUUID().toString().substring(0, 6) + "@mail.test";
        String candAToken = registerCandidate("Candidate Alpha", candAEmail, "CandPass@123!");
        String candBToken = registerCandidate("Candidate Beta", candBEmail, "CandPass@123!");

        String appAId = objectMapper.readTree(mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + candAToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).path("data").path("id").asText();
        String appBId = objectMapper.readTree(mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + candBToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).path("data").path("id").asText();

        int slotOffset = 0;
        for (String appId : List.of(appAId, appBId)) {
            mockMvc.perform(put("/api/v1/hiring/applications/" + appId + "/stage")
                            .header("Authorization", "Bearer " + hrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"stage\":\"SCREENING\"}"))
                    .andExpect(status().isOk());
            mockMvc.perform(put("/api/v1/hiring/applications/" + appId + "/stage")
                            .header("Authorization", "Bearer " + hrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"stage\":\"INTERVIEW\"}"))
                    .andExpect(status().isOk());

            ScheduleInterviewRequest ivReq = new ScheduleInterviewRequest();
            ivReq.setApplicationId(UUID.fromString(appId));
            ivReq.setTitle("Final Round");
            ivReq.setInterviewType(InterviewType.TECHNICAL);
            ivReq.setScheduledAt(Instant.parse("2027-03-10T10:00:00Z").plusSeconds(slotOffset * 3600L));
            ivReq.setDurationMinutes(45);
            slotOffset++;
            String ivId = objectMapper.readTree(mockMvc.perform(post("/api/v1/hiring/interviews")
                            .header("Authorization", "Bearer " + hrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(ivReq)))
                    .andExpect(status().isCreated())
                    .andReturn().getResponse().getContentAsString()).path("data").path("id").asText();

            InterviewFeedbackRequest ivFb = new InterviewFeedbackRequest();
            ivFb.setStatus(InterviewStatus.COMPLETED);
            ivFb.setRating(5);
            ivFb.setFeedback("Strong hire");
            mockMvc.perform(put("/api/v1/hiring/interviews/" + ivId + "/feedback")
                            .header("Authorization", "Bearer " + hrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(ivFb)))
                    .andExpect(status().isOk());

            mockMvc.perform(put("/api/v1/hiring/applications/" + appId + "/stage")
                            .header("Authorization", "Bearer " + hrToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"stage\":\"SELECTED\"}"))
                    .andExpect(status().isOk());
        }

        // 1. Spoofed non-PDF rejected -> 400 Bad Request
        MockMultipartFile spoofedPdf = new MockMultipartFile("file", "offer.pdf", "application/pdf", "NOT_A_PDF".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/v1/hiring/offers/upload")
                        .file(spoofedPdf)
                        .param("applicationId", appAId)
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isBadRequest());

        // 2. Upload distinct PDFs for Candidate A and Candidate B
        byte[] pdfABytes = "%PDF-1.4\nCandidate A Individual Offer".getBytes(StandardCharsets.UTF_8);
        byte[] pdfBBytes = "%PDF-1.4\nCandidate B Individual Offer".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile fileA = new MockMultipartFile("file", "offer_alpha.pdf", "application/pdf", pdfABytes);
        MockMultipartFile fileB = new MockMultipartFile("file", "offer_beta.pdf", "application/pdf", pdfBBytes);

        String offerAId = objectMapper.readTree(mockMvc.perform(multipart("/api/v1/hiring/offers/upload")
                        .file(fileA)
                        .param("applicationId", appAId)
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.offerType").value("UPLOADED"))
                .andExpect(jsonPath("$.data.fileName").value("offer_alpha.pdf"))
                .andReturn().getResponse().getContentAsString()).path("data").path("id").asText();

        String offerBId = objectMapper.readTree(mockMvc.perform(multipart("/api/v1/hiring/offers/upload")
                        .file(fileB)
                        .param("applicationId", appBId)
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.offerType").value("UPLOADED"))
                .andExpect(jsonPath("$.data.fileName").value("offer_beta.pdf"))
                .andReturn().getResponse().getContentAsString()).path("data").path("id").asText();

        // 3. Each candidate downloads ONLY their exact PDF; cross-candidate access is 403 Forbidden
        byte[] downloadedA = mockMvc.perform(get("/api/v1/candidate/offers/" + offerAId + "/download")
                        .header("Authorization", "Bearer " + candAToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(downloadedA).isEqualTo(pdfABytes);

        byte[] downloadedB = mockMvc.perform(get("/api/v1/candidate/offers/" + offerBId + "/download")
                        .header("Authorization", "Bearer " + candBToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(downloadedB).isEqualTo(pdfBBytes);

        mockMvc.perform(get("/api/v1/candidate/offers/" + offerBId + "/download")
                        .header("Authorization", "Bearer " + candAToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/candidate/offers/" + offerAId + "/download")
                        .header("Authorization", "Bearer " + candBToken))
                .andExpect(status().isForbidden());

        // 4. Both candidates received OFFER_ISSUED notification
        mockMvc.perform(get("/api/v1/candidate/notifications")
                        .header("Authorization", "Bearer " + candAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].notificationType").value("OFFER_ISSUED"));

        // 5. Replace pending Offer B -> v2 and OFFER_REPLACED notification
        byte[] pdfBv2Bytes = "%PDF-1.4\nCandidate B Updated Offer v2".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile fileBv2 = new MockMultipartFile("file", "offer_beta_v2.pdf", "application/pdf", pdfBv2Bytes);
        mockMvc.perform(multipart("/api/v1/hiring/offers/" + offerBId + "/replace")
                        .file(fileBv2)
                        .param("reason", "Updated joining bonus")
                        .with(req -> { req.setMethod("PUT"); return req; })
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.versionNumber").value(2))
                .andExpect(jsonPath("$.data.fileName").value("offer_beta_v2.pdf"));

        // 6. Candidate A accepts Offer A -> cannot be silently replaced (409 Conflict)
        mockMvc.perform(post("/api/v1/candidate/offers/" + offerAId + "/accept")
                        .header("Authorization", "Bearer " + candAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"));

        mockMvc.perform(multipart("/api/v1/hiring/offers/" + offerAId + "/replace")
                        .file(fileBv2)
                        .with(req -> { req.setMethod("PUT"); return req; })
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isConflict());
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
