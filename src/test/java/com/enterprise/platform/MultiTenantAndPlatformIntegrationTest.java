package com.enterprise.platform;

import com.enterprise.platform.authentication.dto.CandidateRegisterRequest;
import com.enterprise.platform.authentication.dto.LoginRequest;
import com.enterprise.platform.company.dto.CompanyAdminDtos.*;
import com.enterprise.platform.company.dto.CompanyDtos.*;
import com.enterprise.platform.hiring.EmploymentType;
import com.enterprise.platform.hiring.JobStatus;
import com.enterprise.platform.hiring.dto.HiringDtos.*;
import com.enterprise.platform.modulemanagement.dto.ModuleDtos.AssignModulesRequest;
import com.enterprise.platform.onboarding.OnboardingTaskStatus;
import com.enterprise.platform.onboarding.dto.OnboardingDtos.UpdateOnboardingTaskStatusRequest;
import com.enterprise.platform.role.dto.RoleDtos.CreateRoleRequest;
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

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
class MultiTenantAndPlatformIntegrationTest {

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
    void fullMultiTenantIsolationRbacModuleHiringAndOnboardingFlow() throws Exception {
        // 1. Login as Super Admin
        String superAdminToken = login("superadmin@nexora.test", "TestSuperAdmin@123!");

        // 2. Create Company Alpha and Company Beta
        UUID companyAId = createCompany(superAdminToken, "Alpha Corp");
        UUID companyBId = createCompany(superAdminToken, "Beta Corp");

        // 3. Create Company Admin for Alpha and Beta
        createCompanyAdmin(superAdminToken, companyAId, "Alice Admin", "alice@alpha.test", "AlphaPass@123!");
        createCompanyAdmin(superAdminToken, companyBId, "Bob Admin", "bob@beta.test", "BetaPass@123!");

        String alphaAdminToken = login("alice@alpha.test", "AlphaPass@123!");
        String betaAdminToken = login("bob@beta.test", "BetaPass@123!");

        // 4. Alpha Admin creates custom role & invites HR user
        CreateRoleRequest customRoleReq = new CreateRoleRequest();
        customRoleReq.setName("Talent Recruiter");
        customRoleReq.setDescription("Custom recruiter role");
        MvcResult roleRes = mockMvc.perform(post("/api/v1/company/roles")
                        .header("Authorization", "Bearer " + alphaAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(customRoleReq)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID customRoleId = UUID.fromString(objectMapper.readTree(roleRes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        InviteCompanyUserRequest inviteHr = new InviteCompanyUserRequest();
        inviteHr.setFullName("Hannah HR");
        inviteHr.setEmail("hannah.hr@alpha.test");
        inviteHr.setPassword("HrPass@123!");
        mockMvc.perform(post("/api/v1/company/users/invite")
                        .header("Authorization", "Bearer " + alphaAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inviteHr)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.roles[0]").value("HR_MANAGER"));

        String hrAlphaToken = login("hannah.hr@alpha.test", "HrPass@123!");

        // 5. HR Alpha creates and publishes a Job Opening
        CreateJobRequest jobReq = new CreateJobRequest();
        jobReq.setTitle("Senior Backend Engineer");
        jobReq.setDescription("Java 21 & Spring Boot platform engineer");
        jobReq.setLocation("Remote");
        jobReq.setEmploymentType(EmploymentType.FULL_TIME);
        jobReq.setSalaryRange("$140k - $170k");

        MvcResult jobRes = mockMvc.perform(post("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + hrAlphaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(jobReq)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID jobId = UUID.fromString(objectMapper.readTree(jobRes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        UpdateJobStatusRequest publishReq = new UpdateJobStatusRequest();
        publishReq.setStatus(JobStatus.PUBLISHED);
        mockMvc.perform(put("/api/v1/hiring/jobs/" + jobId + "/status")
                        .header("Authorization", "Bearer " + hrAlphaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(publishReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PUBLISHED"));

        // 6. CROSS-TENANT ISOLATION CHECKS: Beta Admin cannot see or modify Alpha's jobs or roles
        mockMvc.perform(get("/api/v1/hiring/jobs")
                        .header("Authorization", "Bearer " + betaAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        mockMvc.perform(delete("/api/v1/hiring/jobs/" + jobId)
                        .header("Authorization", "Bearer " + betaAdminToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/v1/company/roles/" + customRoleId)
                        .header("Authorization", "Bearer " + betaAdminToken))
                .andExpect(status().isForbidden());

        // 7. MODULE ACCESS CHECK: ONBOARDING is not yet assigned to Alpha -> 403 MODULE_DISABLED
        mockMvc.perform(get("/api/v1/company/onboarding")
                        .header("Authorization", "Bearer " + alphaAdminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("MODULE_DISABLED"));

        // 8. Candidate registers, applies to Alpha's job
        CandidateRegisterRequest candReq = new CandidateRegisterRequest();
        candReq.setFullName("Carlos Candidate");
        candReq.setEmail("carlos@candidate.test");
        candReq.setPassword("CandPass@123!");
        MvcResult candRegRes = mockMvc.perform(post("/api/v1/auth/register/candidate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(candReq)))
                .andExpect(status().isCreated())
                .andReturn();
        String candidateToken = objectMapper.readTree(candRegRes.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();

        MvcResult applyRes = mockMvc.perform(post("/api/v1/candidate/jobs/" + jobId + "/apply")
                        .header("Authorization", "Bearer " + candidateToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"coverLetter\":\"Excited to join Alpha Corp!\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        UUID applicationId = UUID.fromString(objectMapper.readTree(applyRes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        // Advance through selection workflow: APPLIED -> SCREENING -> INTERVIEW -> SELECTED
        for (String stage : List.of("SCREENING", "INTERVIEW", "SELECTED")) {
            mockMvc.perform(put("/api/v1/hiring/applications/" + applicationId + "/stage")
                            .header("Authorization", "Bearer " + hrAlphaToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"stage\":\"" + stage + "\"}"))
                    .andExpect(status().isOk());
        }

        // 9. HR Alpha sends Offer Letter
        SendOfferRequest offerReq = new SendOfferRequest();
        offerReq.setApplicationId(applicationId);
        offerReq.setPositionTitle("Senior Backend Engineer");
        offerReq.setSalaryOffered("$155,000");
        offerReq.setStartDate(LocalDate.now().plusDays(14));
        offerReq.setTerms("Standard full-time employment terms");

        MvcResult offerRes = mockMvc.perform(post("/api/v1/hiring/offers")
                        .header("Authorization", "Bearer " + hrAlphaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(offerReq)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID offerId = UUID.fromString(objectMapper.readTree(offerRes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        // 10. Candidate accepts Offer Letter -> triggers Onboarding automatically
        mockMvc.perform(post("/api/v1/candidate/offers/" + offerId + "/accept")
                        .header("Authorization", "Bearer " + candidateToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"));

        // 11. Super Admin assigns ONBOARDING module to Alpha Corp
        MvcResult modulesRes = mockMvc.perform(get("/api/v1/modules")
                        .header("Authorization", "Bearer " + superAdminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode modulesNode = objectMapper.readTree(modulesRes.getResponse().getContentAsString()).path("data");
        UUID onboardingModuleId = null;
        for (JsonNode m : modulesNode) {
            if ("ONBOARDING".equals(m.path("code").asText())) {
                onboardingModuleId = UUID.fromString(m.path("id").asText());
                break;
            }
        }
        assertThat(onboardingModuleId).isNotNull();

        AssignModulesRequest assignReq = new AssignModulesRequest();
        assignReq.setModuleIds(List.of(onboardingModuleId));
        mockMvc.perform(post("/api/v1/companies/" + companyAId + "/modules")
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(assignReq)))
                .andExpect(status().isOk());

        // 12. Alpha Admin can now access Onboarding & sees the triggered record with 5 tasks!
        MvcResult onboardingRes = mockMvc.perform(get("/api/v1/company/onboarding")
                        .header("Authorization", "Bearer " + alphaAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].tasks.length()").value(5))
                .andReturn();

        UUID firstTaskId = UUID.fromString(objectMapper.readTree(onboardingRes.getResponse().getContentAsString())
                .path("data").get(0).path("tasks").get(0).path("id").asText());

        UpdateOnboardingTaskStatusRequest taskStatusReq = new UpdateOnboardingTaskStatusRequest();
        taskStatusReq.setStatus(OnboardingTaskStatus.COMPLETED);
        mockMvc.perform(put("/api/v1/company/onboarding/tasks/" + firstTaskId + "/status")
                        .header("Authorization", "Bearer " + alphaAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(taskStatusReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));

        // Beta Admin still cannot see Alpha's onboarding records (and doesn't have ONBOARDING enabled)
        mockMvc.perform(get("/api/v1/company/onboarding")
                        .header("Authorization", "Bearer " + betaAdminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("MODULE_DISABLED"));

        // 13. Super Admin lists & removes a Company Admin, creates custom module, and removes an assigned module
        MvcResult adminsRes = mockMvc.perform(get("/api/v1/companies/" + companyBId + "/admins")
                        .header("Authorization", "Bearer " + superAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andReturn();
        UUID betaAdminMembershipId = UUID.fromString(objectMapper.readTree(adminsRes.getResponse().getContentAsString())
                .path("data").get(0).path("membershipId").asText());

        mockMvc.perform(delete("/api/v1/companies/" + companyBId + "/admins/" + betaAdminMembershipId)
                        .header("Authorization", "Bearer " + superAdminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/companies/" + companyBId + "/admins")
                        .header("Authorization", "Bearer " + superAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));

        // Create custom module & assign/remove it
        MvcResult customModRes = mockMvc.perform(post("/api/v1/modules")
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"PAYROLL\",\"name\":\"Payroll & Benefits\",\"description\":\"Custom payroll\",\"activeByDefault\":false}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.code").value("PAYROLL"))
                .andReturn();
        UUID payrollModId = UUID.fromString(objectMapper.readTree(customModRes.getResponse().getContentAsString())
                .path("data").path("id").asText());

        AssignModulesRequest assignPayroll = new AssignModulesRequest();
        assignPayroll.setModuleIds(List.of(payrollModId));
        MvcResult assignedRes = mockMvc.perform(post("/api/v1/companies/" + companyBId + "/modules")
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(assignPayroll)))
                .andExpect(status().isOk())
                .andReturn();

        UUID assignedPayrollCmId = null;
        for (JsonNode cm : objectMapper.readTree(assignedRes.getResponse().getContentAsString()).path("data")) {
            if ("PAYROLL".equals(cm.path("moduleCode").asText())) {
                assignedPayrollCmId = UUID.fromString(cm.path("id").asText());
            }
        }
        assertThat(assignedPayrollCmId).isNotNull();

        mockMvc.perform(delete("/api/v1/companies/" + companyBId + "/modules/" + assignedPayrollCmId)
                        .header("Authorization", "Bearer " + superAdminToken))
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
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();
    }

    private UUID createCompany(String token, String name) throws Exception {
        CreateCompanyRequest req = new CreateCompanyRequest();
        req.setName(name);
        req.setIndustry("Technology");
        req.setSize("50-200");
        MvcResult res = mockMvc.perform(post("/api/v1/companies")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("id").asText());
    }

    private void createCompanyAdmin(String token, UUID companyId, String fullName, String email, String password) throws Exception {
        CreateCompanyAdminRequest req = new CreateCompanyAdminRequest();
        req.setFullName(fullName);
        req.setEmail(email);
        req.setPassword(password);
        mockMvc.perform(post("/api/v1/companies/" + companyId + "/admins")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated());
    }
}
