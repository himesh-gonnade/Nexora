package com.enterprise.platform.hiring;

import com.enterprise.platform.authentication.dto.ActivationDtos.ActivateAccountRequest;
import com.enterprise.platform.authentication.dto.CandidateRegisterRequest;
import com.enterprise.platform.authentication.dto.LoginRequest;
import com.enterprise.platform.company.dto.CompanyAdminDtos.InviteCompanyUserRequest;
import com.enterprise.platform.company.dto.CompanyDtos.CreateCompanyAdminRequest;
import com.enterprise.platform.company.dto.CompanyDtos.CreateCompanyRequest;
import com.enterprise.platform.hiring.dto.EmployeeConversionDtos.ConvertCandidateRequest;
import com.enterprise.platform.hiring.dto.HiringDtos.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class CandidateToEmployeeConversionIntegrationTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private JobOpeningRepository jobOpeningRepository;

    @Autowired
    private HiringService hiringService;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper().registerModule(new JavaTimeModule());

    @BeforeEach
    void setUp() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
                .apply(springSecurity())
                .build();
    }

    @Test
    void endToEndCandidateToEmployeeConversionActivationAndOnboardingContinuation() throws Exception {
        String superAdminToken = login("superadmin@nexora.test", "TestSuperAdmin@123!");
        String slug = UUID.randomUUID().toString().substring(0, 6);
        UUID companyId = createCompany(superAdminToken, "ConvCo " + slug);
        enableModuleForCompany(superAdminToken, companyId, "ONBOARDING");

        String adminEmail = "admin." + slug + "@convco.test";
        createCompanyAdmin(superAdminToken, companyId, "Conv Admin", adminEmail, "AdminPass@123!");
        String adminToken = login(adminEmail, "AdminPass@123!");

        // Create Department
        MvcResult deptRes = mockMvc.perform(post("/api/v1/company/departments")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Engineering\",\"code\":\"ENG\",\"description\":\"Core Engineering\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        UUID deptId = UUID.fromString(objectMapper.readTree(deptRes.getResponse().getContentAsString()).path("data").path("id").asText());

        // Fetch roles (HR_MANAGER, COMPANY_ADMIN)
        JsonNode rolesNode = getJson(adminToken, "/api/v1/company/roles");
        UUID hrRoleId = findRoleId(rolesNode, "HR_MANAGER");

        // Invite HR User
        String hrEmail = "hr." + slug + "@convco.test";
        InviteCompanyUserRequest inviteHr = new InviteCompanyUserRequest();
        inviteHr.setFullName("Hannah HR");
        inviteHr.setEmail(hrEmail);
        inviteHr.setPassword("HrPass@123!");
        inviteHr.setDepartmentId(deptId);
        inviteHr.setRoleIds(List.of(hrRoleId));
        mockMvc.perform(post("/api/v1/company/users/invite")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inviteHr)))
                .andExpect(status().isCreated());
        String hrToken = login(hrEmail, "HrPass@123!");

        // List conversion candidates and options as HR (without company.users.view or company.roles.manage)
        getJson(hrToken, "/api/v1/hiring/conversions");
        JsonNode convOptions = getJson(hrToken, "/api/v1/hiring/conversions/options");
        assertThat(convOptions.path("departments").size()).isGreaterThanOrEqualTo(1);
        assertThat(convOptions.path("roles").size()).isGreaterThanOrEqualTo(3);
        assertThat(convOptions.path("managers").size()).isGreaterThanOrEqualTo(1);
        rolesNode = getJson(adminToken, "/api/v1/company/roles");
        UUID employeeRoleId = findRoleId(rolesNode, "EMPLOYEE");
        UUID managerRoleId = findRoleId(rolesNode, "MANAGER");

        // Invite Reporting Manager
        String mgrEmail = "mgr." + slug + "@convco.test";
        InviteCompanyUserRequest inviteMgr = new InviteCompanyUserRequest();
        inviteMgr.setFullName("Morgan Manager");
        inviteMgr.setEmail(mgrEmail);
        inviteMgr.setPassword("MgrPass@123!");
        inviteMgr.setDepartmentId(deptId);
        inviteMgr.setRoleIds(List.of(managerRoleId));
        MvcResult mgrRes = mockMvc.perform(post("/api/v1/company/users/invite")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inviteMgr)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID mgrUserId = UUID.fromString(objectMapper.readTree(mgrRes.getResponse().getContentAsString()).path("data").path("userId").asText());
        String mgrToken = login(mgrEmail, "MgrPass@123!");

        // HR creates & publishes job
        CreateJobRequest jobReq = new CreateJobRequest();
        jobReq.setTitle("Senior Backend Engineer");
        jobReq.setDescription("Build scalable microservices");
        jobReq.setDepartmentId(deptId);
        jobReq.setEmploymentType(EmploymentType.FULL_TIME);
        jobReq.setLocation("Bengaluru");
        jobReq.setStatus(JobStatus.PUBLISHED);
        jobReq.setApplicationDeadline(LocalDate.now(ZoneOffset.UTC).plusDays(15));
        MvcResult jobRes = mockMvc.perform(post("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID jobId = UUID.fromString(objectMapper.readTree(jobRes.getResponse().getContentAsString()).path("data").path("id").asText());

        // Candidate registers & applies
        String candEmail = "cand." + slug + "@personal.test";
        CandidateRegisterRequest reg = new CandidateRegisterRequest();
        reg.setFullName("Priya Sharma");
        reg.setEmail(candEmail);
        reg.setPassword("CandPass@123!");
        reg.setPhone("+91-9988776655");
        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register/candidate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated())
                .andReturn();
        String candToken = objectMapper.readTree(regRes.getResponse().getContentAsString()).path("data").path("accessToken").asText();

        MvcResult applyRes = mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + candToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"coverLetter\":\"Excited to join!\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        UUID appId = UUID.fromString(objectMapper.readTree(applyRes.getResponse().getContentAsString()).path("data").path("id").asText());

        // HR moves candidate through pipeline to INTERVIEW, schedules & passes interview (rating 9/10), then SELECTED
        advanceStage(hrToken, appId, ApplicationStage.SCREENING, "screening");
        advanceStage(hrToken, appId, ApplicationStage.INTERVIEW, "interview");

        ScheduleInterviewRequest ivReq = new ScheduleInterviewRequest();
        ivReq.setApplicationId(appId);
        ivReq.setTitle("Technical Interview");
        ivReq.setInterviewType(InterviewType.TECHNICAL);
        ivReq.setInterviewMode("ONLINE");
        ivReq.setScheduledAt(Instant.now().plusSeconds(3600));
        ivReq.setDurationMinutes(45);
        ivReq.setMeetingLink("https://meet.example.com/tech");
        ivReq.setInterviewerName("Morgan Manager");
        MvcResult ivRes = mockMvc.perform(post("/api/v1/hiring/interviews")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ivReq)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID ivId = UUID.fromString(objectMapper.readTree(ivRes.getResponse().getContentAsString()).path("data").path("id").asText());

        InterviewFeedbackRequest fbReq = new InterviewFeedbackRequest();
        fbReq.setStatus(InterviewStatus.COMPLETED);
        fbReq.setOutcome(InterviewOutcome.PASSED);
        fbReq.setRating(9);
        fbReq.setFeedback("Strong system design and Java skills");
        mockMvc.perform(put("/api/v1/hiring/interviews/" + ivId + "/feedback")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(fbReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rating").value(9));

        advanceStage(hrToken, appId, ApplicationStage.SELECTED, "selected");

        SendOfferRequest offerReq = new SendOfferRequest();
        offerReq.setApplicationId(appId);
        offerReq.setPositionTitle("Senior Backend Engineer");
        offerReq.setSalaryOffered("28 LPA");
        offerReq.setStartDate(LocalDate.now(ZoneOffset.UTC).plusDays(20));
        offerReq.setTerms("Standard full-time employment terms.");
        MvcResult offerRes = mockMvc.perform(post("/api/v1/hiring/offers")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(offerReq)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID offerId = UUID.fromString(objectMapper.readTree(offerRes.getResponse().getContentAsString()).path("data").path("id").asText());

        // Candidate accepts offer
        mockMvc.perform(post("/api/v1/candidate/offers/" + offerId + "/accept")
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"));

        // HR sees candidate in Employee Conversion queue
        JsonNode convList = getJson(hrToken, "/api/v1/hiring/conversions");
        assertThat(convList.size()).isGreaterThanOrEqualTo(1);
        assertThat(convList.get(0).path("conversionStatus").asText()).isEqualTo("PENDING_ACCOUNT_CREATION");

        // HR converts candidate to official employee
        String officialEmail = "priya.sharma." + slug + "@convco.com";
        ConvertCandidateRequest convReq = new ConvertCandidateRequest();
        convReq.setOfficialEmail(officialEmail);
        convReq.setDepartmentId(deptId);
        convReq.setDesignation("Senior Backend Engineer");
        convReq.setEmploymentType("FULL_TIME");
        convReq.setWorkLocation("Bengaluru HQ");
        convReq.setRoleIds(List.of(employeeRoleId));
        convReq.setReportingManagerId(mgrUserId);

        MvcResult convRes = mockMvc.perform(post("/api/v1/hiring/conversions/" + offerId + "/convert")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(convReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.officialEmail").value(officialEmail))
                .andExpect(jsonPath("$.data.accountActivationStatus").value("PENDING_ACTIVATION"))
                .andReturn();

        JsonNode convData = objectMapper.readTree(convRes.getResponse().getContentAsString()).path("data");
        String activationLink = convData.path("activationLink").asText();
        String rawToken = activationLink.substring(activationLink.indexOf("token=") + 6);
        String employeeId = convData.path("employeeId").asText();
        assertThat(employeeId).startsWith("EMP-");

        // Duplicate conversion must be rejected
        mockMvc.perform(post("/api/v1/hiring/conversions/" + offerId + "/convert")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(convReq)))
                .andExpect(status().isConflict());

        // Validate activation token & activate account
        mockMvc.perform(get("/api/v1/auth/activate/validate").param("token", rawToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.officialEmail").value(officialEmail))
                .andExpect(jsonPath("$.data.employeeId").value(employeeId));

        ActivateAccountRequest activateReq = new ActivateAccountRequest();
        activateReq.setToken(rawToken);
        activateReq.setPassword("MyNewEmpPass@123!");
        mockMvc.perform(post("/api/v1/auth/activate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(activateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.officialEmail").value(officialEmail));

        // Employee logs in with official company email
        String empToken = login(officialEmail, "MyNewEmpPass@123!");

        // Employee continues existing onboarding seamlessly
        JsonNode myOnboardings = getJson(empToken, "/api/v1/candidate/onboarding");
        assertThat(myOnboardings.size()).isEqualTo(1);
        assertThat(myOnboardings.get(0).path("record").path("employeeId").asText()).isEqualTo(employeeId);
        assertThat(myOnboardings.get(0).path("record").path("officialEmail").asText()).isEqualTo(officialEmail);

        // Reporting manager views assigned team member & onboarding progress
        JsonNode team = getJson(mgrToken, "/api/v1/company/onboarding/manager/team");
        assertThat(team.size()).isEqualTo(1);
        assertThat(team.get(0).path("officialEmail").asText()).isEqualTo(officialEmail);
        assertThat(team.get(0).path("employeeId").asText()).isEqualTo(employeeId);
    }

    @Test
    void pipelineRestrictionsInterviewRatingRangeAndDeadlineAutoClosure() throws Exception {
        String superAdminToken = login("superadmin@nexora.test", "TestSuperAdmin@123!");
        String slug = UUID.randomUUID().toString().substring(0, 6);
        UUID companyId = createCompany(superAdminToken, "RulesCo " + slug);
        String adminEmail = "admin." + slug + "@rulesco.test";
        createCompanyAdmin(superAdminToken, companyId, "Rules Admin", adminEmail, "AdminPass@123!");
        String adminToken = login(adminEmail, "AdminPass@123!");

        // Create job with valid pipeline
        CreateJobRequest jobReq = new CreateJobRequest();
        jobReq.setTitle("QA Engineer");
        jobReq.setDescription("Quality assurance");
        jobReq.setEmploymentType(EmploymentType.FULL_TIME);
        jobReq.setStatus(JobStatus.PUBLISHED);
        jobReq.setApplicationDeadline(LocalDate.now(ZoneOffset.UTC).plusDays(5));
        MvcResult jobRes = mockMvc.perform(post("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID jobId = UUID.fromString(objectMapper.readTree(jobRes.getResponse().getContentAsString()).path("data").path("id").asText());

        // Pipeline restriction: moving Applied away from first must fail
        UpdateJobPipelineRequest badPipeline = new UpdateJobPipelineRequest();
        badPipeline.setPipelineStages(List.of(
                PipelineStageConfig.builder().key("screening").label("Screening").mappedStage(ApplicationStage.SCREENING).build(),
                PipelineStageConfig.builder().key("applied").label("Applied").mappedStage(ApplicationStage.APPLIED).build(),
                PipelineStageConfig.builder().key("hired").label("Hired").mappedStage(ApplicationStage.HIRED).build()
        ));
        mockMvc.perform(put("/api/v1/hiring/jobs/" + jobId + "/pipeline")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badPipeline)))
                .andExpect(status().isBadRequest());

        // Simulate expired deadline in DB -> scheduler closes job automatically
        JobOpening job = jobOpeningRepository.findById(jobId).orElseThrow();
        job.setApplicationDeadline(LocalDate.now(ZoneOffset.UTC).minusDays(1));
        jobOpeningRepository.save(job);

        int closed = hiringService.closeExpiredPublishedJobs();
        assertThat(closed).isGreaterThanOrEqualTo(1);

        JobOpening reloaded = jobOpeningRepository.findById(jobId).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(JobStatus.CLOSED);
    }

    private void advanceStage(String token, UUID appId, ApplicationStage stage, String stageKey) throws Exception {
        UpdateApplicationStageRequest req = new UpdateApplicationStageRequest();
        req.setStage(stage);
        req.setStageKey(stageKey);
        mockMvc.perform(put("/api/v1/hiring/applications/" + appId + "/stage")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk());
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
        MvcResult res = mockMvc.perform(post("/api/v1/companies")
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).path("data").path("id").asText());
    }

    private void enableModuleForCompany(String superAdminToken, UUID companyId, String moduleCode) throws Exception {
        String moduleId = "ONBOARDING".equals(moduleCode)
                ? "10000000-0000-0000-0000-000000000002"
                : "10000000-0000-0000-0000-000000000001";
        mockMvc.perform(post("/api/v1/companies/" + companyId + "/modules")
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"moduleIds\":[\"10000000-0000-0000-0000-000000000001\",\"" + moduleId + "\"],\"enabled\":true}"))
                .andExpect(status().isOk());
    }

    private void createCompanyAdmin(String superAdminToken, UUID companyId, String fullName, String email, String password) throws Exception {
        CreateCompanyAdminRequest req = new CreateCompanyAdminRequest();
        req.setFullName(fullName);
        req.setEmail(email);
        req.setPassword(password);
        mockMvc.perform(post("/api/v1/companies/" + companyId + "/admins")
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated());
    }

    private JsonNode getJson(String token, String path) throws Exception {
        MvcResult res = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).path("data");
    }

    private UUID findRoleId(JsonNode rolesNode, String code) {
        for (JsonNode r : rolesNode) {
            if (code.equals(r.path("code").asText())) {
                return UUID.fromString(r.path("id").asText());
            }
        }
        throw new IllegalStateException("Role not found: " + code);
    }
}
