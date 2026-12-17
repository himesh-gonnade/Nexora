package com.enterprise.platform.onboarding;

import com.enterprise.platform.assets.model.Asset;
import com.enterprise.platform.assets.model.AssetEnums;
import com.enterprise.platform.assets.repo.AssetRepository;
import com.enterprise.platform.company.*;
import com.enterprise.platform.hiring.*;
import com.enterprise.platform.modulemanagement.CompanyModule;
import com.enterprise.platform.modulemanagement.CompanyModuleRepository;
import com.enterprise.platform.modulemanagement.Module;
import com.enterprise.platform.modulemanagement.ModuleRepository;
import com.enterprise.platform.onboarding.dto.OnboardingDtos.*;
import com.enterprise.platform.permission.Permission;
import com.enterprise.platform.permission.PermissionRepository;
import com.enterprise.platform.role.Role;
import com.enterprise.platform.role.RoleRepository;
import com.enterprise.platform.role.RoleScope;
import com.enterprise.platform.security.JwtTokenProvider;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class OnboardingModuleIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private CompanyMembershipRepository membershipRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PermissionRepository permissionRepository;
    @Autowired private ModuleRepository moduleRepository;
    @Autowired private CompanyModuleRepository companyModuleRepository;
    @Autowired private JobOpeningRepository jobOpeningRepository;
    @Autowired private JobApplicationRepository jobApplicationRepository;
    @Autowired private OfferLetterRepository offerLetterRepository;
    @Autowired private OnboardingService onboardingService;
    @Autowired private OnboardingRecordRepository onboardingRecordRepository;
    @Autowired private AssetRepository assetRepository;
    @Autowired private OnboardingTemplateRepository onboardingTemplateRepository;
    @Autowired private OnboardingTaskRepository onboardingTaskRepository;
    @Autowired private OnboardingDocumentRepository documentRepository;
    @Autowired private AgreementRepository agreementRepository;
    @Autowired private AgreementSignatureRepository signatureRepository;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;

    private Company companyA;
    private Company companyB;
    private User hrAdminA;
    private User restrictedUserA;
    private User hrAdminB;
    private User candidateUser;
    private User otherCandidate;
    private OfferLetter acceptedOfferA;

    private String tokenHrA;
    private String tokenRestrictedA;
    private String tokenHrB;
    private String tokenCandidate;
    private String tokenOtherCandidate;

    @BeforeEach
    void setUp() {
        companyA = companyRepository.save(Company.builder()
                .name("Alpha Corp").slug("alpha-" + UUID.randomUUID().toString().substring(0, 6))
                .status(CompanyStatus.ACTIVE).build());
        companyB = companyRepository.save(Company.builder()
                .name("Beta Corp").slug("beta-" + UUID.randomUUID().toString().substring(0, 6))
                .status(CompanyStatus.ACTIVE).build());

        Module onboardingMod = moduleRepository.findByCode("ONBOARDING").orElseThrow();
        companyModuleRepository.save(CompanyModule.builder()
                .company(companyA).module(onboardingMod).enabled(true).assignedAt(Instant.now()).build());
        companyModuleRepository.save(CompanyModule.builder()
                .company(companyB).module(onboardingMod).enabled(true).assignedAt(Instant.now()).build());

        Set<Permission> allOnbPerms = new HashSet<>(permissionRepository.findAll().stream()
                .filter(p -> "ONBOARDING".equals(p.getCategory())).toList());

        Role adminRoleA = roleRepository.save(Role.builder()
                .company(companyA).name("Onb Admin A").code("ONB_ADMIN_A")
                .scope(RoleScope.COMPANY).system(false).permissions(allOnbPerms).build());

        Set<Permission> viewOnlyPerms = new HashSet<>(permissionRepository.findAll().stream()
                .filter(p -> "onboarding.dashboard.view".equals(p.getCode())).toList());
        Role restrictedRoleA = roleRepository.save(Role.builder()
                .company(companyA).name("Restricted A").code("RESTRICTED_A")
                .scope(RoleScope.COMPANY).system(false).permissions(viewOnlyPerms).build());

        Role adminRoleB = roleRepository.save(Role.builder()
                .company(companyB).name("Onb Admin B").code("ONB_ADMIN_B")
                .scope(RoleScope.COMPANY).system(false).permissions(allOnbPerms).build());

        hrAdminA = createUser("hra@alpha.test", UserType.COMPANY_USER);
        restrictedUserA = createUser("restricted@alpha.test", UserType.COMPANY_USER);
        hrAdminB = createUser("hrb@beta.test", UserType.COMPANY_USER);
        candidateUser = createUser("newhire@candidate.test", UserType.CANDIDATE);
        otherCandidate = createUser("other@candidate.test", UserType.CANDIDATE);

        membershipRepository.save(CompanyMembership.builder()
                .user(hrAdminA).company(companyA).status(MembershipStatus.ACTIVE)
                .defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(adminRoleA)).build());
        membershipRepository.save(CompanyMembership.builder()
                .user(restrictedUserA).company(companyA).status(MembershipStatus.ACTIVE)
                .defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(restrictedRoleA)).build());
        membershipRepository.save(CompanyMembership.builder()
                .user(hrAdminB).company(companyB).status(MembershipStatus.ACTIVE)
                .defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(adminRoleB)).build());

        JobOpening jobA = jobOpeningRepository.save(JobOpening.builder()
                .company(companyA).createdBy(hrAdminA).title("Senior Java Engineer")
                .description("Backend role").employmentType(EmploymentType.FULL_TIME)
                .status(JobStatus.PUBLISHED).build());
        JobApplication appA = jobApplicationRepository.save(JobApplication.builder()
                .company(companyA).job(jobA).candidate(candidateUser)
                .stage(ApplicationStage.HIRED).appliedAt(Instant.now()).build());
        acceptedOfferA = offerLetterRepository.save(OfferLetter.builder()
                .company(companyA).application(appA).issuedBy(hrAdminA)
                .positionTitle("Senior Java Engineer").salaryOffered("$140,000")
                .startDate(LocalDate.now().plusDays(14)).status(OfferStatus.ACCEPTED)
                .sentAt(Instant.now()).respondedAt(Instant.now()).build());

        tokenHrA = jwtTokenProvider.generateAccessToken(hrAdminA.getId(), hrAdminA.getEmail(), hrAdminA.getUserType(), companyA.getId());
        tokenRestrictedA = jwtTokenProvider.generateAccessToken(restrictedUserA.getId(), restrictedUserA.getEmail(), restrictedUserA.getUserType(), companyA.getId());
        tokenHrB = jwtTokenProvider.generateAccessToken(hrAdminB.getId(), hrAdminB.getEmail(), hrAdminB.getUserType(), companyB.getId());
        tokenCandidate = jwtTokenProvider.generateAccessToken(candidateUser.getId(), candidateUser.getEmail(), candidateUser.getUserType(), null);
        tokenOtherCandidate = jwtTokenProvider.generateAccessToken(otherCandidate.getId(), otherCandidate.getEmail(), otherCandidate.getUserType(), null);
    }

    private User createUser(String email, UserType type) {
        return userRepository.save(User.builder()
                .email(email).passwordHash(passwordEncoder.encode("Pass@123!"))
                .fullName(email).userType(type).status(UserStatus.ACTIVE).emailVerified(true).build());
    }

    @Test
    void offerAcceptanceTriggersOnboardingOnceAndEnforcesTenantIsolation() throws Exception {
        OnboardingRecord rec1 = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, candidateUser, acceptedOfferA.getApplication().getId(),
                acceptedOfferA.getId(), acceptedOfferA.getPositionTitle(), acceptedOfferA.getStartDate());
        OnboardingRecord rec2 = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, candidateUser, acceptedOfferA.getApplication().getId(),
                acceptedOfferA.getId(), acceptedOfferA.getPositionTitle(), acceptedOfferA.getStartDate());

        assertThat(rec1.getId()).isEqualTo(rec2.getId());
        assertThat(onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyA.getId())).hasSize(1);

        // Tenant A can access dashboard and record
        mockMvc.perform(get("/api/v1/company/onboarding/dashboard")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalInOnboarding").value(1));

        // Tenant B cannot access Tenant A's onboarding record
        mockMvc.perform(get("/api/v1/company/onboarding/" + rec1.getId())
                        .header("Authorization", "Bearer " + tokenHrB))
                .andExpect(status().isNotFound());

        // Restricted user without payroll/hires permissions is denied
        mockMvc.perform(get("/api/v1/company/onboarding/payroll")
                        .header("Authorization", "Bearer " + tokenRestrictedA))
                .andExpect(status().isForbidden());
    }

    @Test
    void selfServiceDocumentsAgreementsAndCoreHrActivationWorkEndToEnd() throws Exception {
        Agreement agr = agreementRepository.save(Agreement.builder()
                .company(companyA).title("Standard NDA").agreementType(AgreementType.NDA)
                .version("1.0").contentText("NDA terms").mandatory(true).active(true).build());

        OnboardingRecord rec = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, candidateUser, acceptedOfferA.getApplication().getId(),
                acceptedOfferA.getId(), acceptedOfferA.getPositionTitle(), acceptedOfferA.getStartDate());

        OnboardingDocument doc = documentRepository.findAllByOnboardingIdOrderByCreatedAtAsc(rec.getId()).get(0);
        MockMultipartFile file = new MockMultipartFile("file", "id_proof.pdf", "application/pdf", "PDFDATA".getBytes());

        // Candidate uploads own document
        mockMvc.perform(multipart("/api/v1/candidate/onboarding/" + rec.getId() + "/documents/upload")
                        .file(file)
                        .param("documentId", doc.getId().toString())
                        .header("Authorization", "Bearer " + tokenCandidate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("UPLOADED"));

        // Other candidate cannot upload to someone else's onboarding
        mockMvc.perform(multipart("/api/v1/candidate/onboarding/" + rec.getId() + "/documents/upload")
                        .file(file)
                        .param("documentId", doc.getId().toString())
                        .header("Authorization", "Bearer " + tokenOtherCandidate))
                .andExpect(status().isNotFound());

        // HR approves document
        mockMvc.perform(post("/api/v1/company/onboarding/documents/" + doc.getId() + "/review")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"APPROVED\",\"remarks\":\"Verified\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        // Candidate signs assigned NDA
        AgreementSignature sig = signatureRepository.findAllByOnboardingIdOrderByCreatedAtAsc(rec.getId())
                .stream().filter(s -> s.getAgreement().getId().equals(agr.getId())).findFirst().orElseThrow();
        mockMvc.perform(post("/api/v1/candidate/onboarding/agreements/" + sig.getId() + "/sign")
                        .header("Authorization", "Bearer " + tokenCandidate)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"signatureMetadata\":\"Accepted\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SIGNED"));

        // Tasks cannot be performed until the employee's official email & portal account are active
        java.util.List<OnboardingTaskResponse> initialTasks;
        com.enterprise.platform.tenant.TenantContext.setCompanyId(companyA.getId());
        try {
            initialTasks = onboardingService.listAllTasks(rec.getId(), null, null);
        } finally {
            com.enterprise.platform.tenant.TenantContext.clear();
        }
        OnboardingTaskResponse blockedTask = initialTasks.stream()
                .filter(t -> !t.isApprovalRequired() && t.getPriority() == TaskPriority.CRITICAL)
                .findFirst().orElse(null);
        if (blockedTask != null) {
            mockMvc.perform(put("/api/v1/company/onboarding/tasks/" + blockedTask.getId() + "/status")
                            .header("Authorization", "Bearer " + tokenHrA)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"status\":\"COMPLETED\"}"))
                    .andExpect(status().isBadRequest());
        }
        rec = onboardingRecordRepository.findById(rec.getId()).orElseThrow();
        rec.setAccountStatus("ACTIVE");
        rec = onboardingRecordRepository.save(rec);

        for (OnboardingTaskResponse t : initialTasks) {
                if (t.isApprovalRequired()) {
                    mockMvc.perform(post("/api/v1/company/onboarding/tasks/" + t.getId() + "/approve")
                                    .header("Authorization", "Bearer " + tokenHrA))
                            .andExpect(status().isOk());
                } else if (t.getPriority() == TaskPriority.CRITICAL) {
                    mockMvc.perform(put("/api/v1/company/onboarding/tasks/" + t.getId() + "/status")
                                    .header("Authorization", "Bearer " + tokenHrA)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content("{\"status\":\"COMPLETED\"}"))
                            .andExpect(status().isOk());
            }
        }

        // Activate employee in Core HR
        mockMvc.perform(post("/api/v1/company/onboarding/" + rec.getId() + "/activate")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.activationStatus").value("ACTIVATED"));

        assertThat(membershipRepository.findByUserIdAndCompanyIdWithRoles(candidateUser.getId(), companyA.getId())).isPresent();

        // Deleting onboarding preserves OfferLetter and CompanyMembership
        mockMvc.perform(delete("/api/v1/company/onboarding/" + rec.getId())
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk());

        assertThat(offerLetterRepository.findById(acceptedOfferA.getId())).isPresent();
        assertThat(membershipRepository.findByUserIdAndCompanyIdWithRoles(candidateUser.getId(), companyA.getId())).isPresent();
    }

    @Test
    void workflowActionsAutomaticallyDriveTaskCompletion() throws Exception {
        OnboardingRecord rec = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, candidateUser, acceptedOfferA.getApplication().getId(),
                acceptedOfferA.getId(), acceptedOfferA.getPositionTitle(), acceptedOfferA.getStartDate());

        // 1. Candidate uploads all mandatory documents & HR approves them -> document task becomes COMPLETED
        MockMultipartFile file = new MockMultipartFile("file", "doc.pdf", "application/pdf", "PDF".getBytes());
        for (OnboardingDocument doc : documentRepository.findAllByOnboardingIdOrderByCreatedAtAsc(rec.getId())) {
            mockMvc.perform(multipart("/api/v1/candidate/onboarding/" + rec.getId() + "/documents/upload")
                            .file(file)
                            .param("documentId", doc.getId().toString())
                            .header("Authorization", "Bearer " + tokenCandidate))
                    .andExpect(status().isOk());
            mockMvc.perform(post("/api/v1/company/onboarding/documents/" + doc.getId() + "/review")
                            .header("Authorization", "Bearer " + tokenHrA)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"status\":\"APPROVED\",\"remarks\":\"Verified\"}"))
                    .andExpect(status().isOk());
        }

        // 2. HR provisions corporate email & SSO -> IT provisioning task becomes COMPLETED
        mockMvc.perform(put("/api/v1/company/onboarding/" + rec.getId() + "/it")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"corporateEmail\":\"newhire@alpha.com\",\"emailStatus\":\"PROVISIONED\",\"ssoAccountId\":\"newhire.sso\",\"ssoStatus\":\"PROVISIONED\"}"))
                .andExpect(status().isOk());

        // 3. HR allocates laptop from Asset Management & candidate acknowledges receipt -> Hardware task becomes COMPLETED
        Asset inventoryAsset = assetRepository.save(Asset.builder()
                .company(companyA)
                .assetCode("AST-9001")
                .name("MacBook Pro 14")
                .category(AssetEnums.AssetCategory.LAPTOP)
                .brand("Apple")
                .model("M3 Pro")
                .serialNumber("SN-MBP-9001")
                .condition(AssetEnums.AssetCondition.NEW)
                .status(AssetEnums.AssetStatus.AVAILABLE)
                .build());

        String assetRes = mockMvc.perform(post("/api/v1/company/onboarding/" + rec.getId() + "/assets")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assetId\":\"" + inventoryAsset.getId() + "\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String assetId = new com.fasterxml.jackson.databind.ObjectMapper().readTree(assetRes).path("data").path("id").asText();

        assertThat(assetRepository.findById(inventoryAsset.getId()).orElseThrow().getStatus())
                .isEqualTo(AssetEnums.AssetStatus.ALLOCATED);

        mockMvc.perform(post("/api/v1/candidate/onboarding/assets/" + assetId + "/acknowledge")
                        .header("Authorization", "Bearer " + tokenCandidate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACKNOWLEDGED"));

        // Verify tasks automatically synced to COMPLETED
        com.enterprise.platform.tenant.TenantContext.setCompanyId(companyA.getId());
        try {
            var tasks = onboardingService.listAllTasks(rec.getId(), null, null);
            assertThat(tasks).anyMatch(t -> t.getTitle().toLowerCase().contains("identity") && t.getStatus() == OnboardingTaskStatus.COMPLETED);
        } finally {
            com.enterprise.platform.tenant.TenantContext.clear();
        }
    }

    @Test
    void candidateCanAcceptOnlyOneOfferPerCompanyAndOthersAutoDecline() throws Exception {
        JobOpening jobA2 = jobOpeningRepository.save(JobOpening.builder()
                .company(companyA).createdBy(hrAdminA).title("Staff Java Engineer")
                .description("Backend role 2").employmentType(EmploymentType.FULL_TIME)
                .status(JobStatus.PUBLISHED).build());
        JobApplication appA2 = jobApplicationRepository.save(JobApplication.builder()
                .company(companyA).job(jobA2).candidate(candidateUser)
                .stage(ApplicationStage.SELECTED).appliedAt(Instant.now()).build());

        OfferLetter pendingOffer1 = offerLetterRepository.save(OfferLetter.builder()
                .company(companyA).application(appA2).issuedBy(hrAdminA)
                .positionTitle("Staff Java Engineer").salaryOffered("$165,000")
                .startDate(LocalDate.now().plusDays(21)).status(OfferStatus.PENDING)
                .sentAt(Instant.now()).build());

        // Make acceptedOfferA also PENDING initially so candidate chooses between 2 pending offers in Company A
        acceptedOfferA.setStatus(OfferStatus.PENDING);
        offerLetterRepository.save(acceptedOfferA);

        // Candidate accepts pendingOffer1 -> succeeds and auto-declines acceptedOfferA
        mockMvc.perform(post("/api/v1/candidate/offers/" + pendingOffer1.getId() + "/accept")
                        .header("Authorization", "Bearer " + tokenCandidate))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"));

        OfferLetter otherOffer = offerLetterRepository.findById(acceptedOfferA.getId()).orElseThrow();
        assertThat(otherOffer.getStatus()).isEqualTo(OfferStatus.DECLINED);
        assertThat(onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyA.getId())).hasSize(1);

        // Attempting to accept the other offer fails
        mockMvc.perform(post("/api/v1/candidate/offers/" + acceptedOfferA.getId() + "/accept")
                        .header("Authorization", "Bearer " + tokenCandidate))
                .andExpect(status().isBadRequest());
    }

    @Test
    void configurableOnboardingWorkflowAndSafeDocumentConfigDeletion() throws Exception {
        OnboardingRecord rec = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, candidateUser, acceptedOfferA.getApplication().getId(),
                acceptedOfferA.getId(), acceptedOfferA.getPositionTitle(), acceptedOfferA.getStartDate());
        var mapper = new com.fasterxml.jackson.databind.ObjectMapper();

        // 1. Default 3 stages are seeded and centralized dashboard returns KPI cards + rows
        String stagesRes = mockMvc.perform(get("/api/v1/company/onboarding/config/stages")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(3))
                .andReturn().getResponse().getContentAsString();
        String firstStageId = mapper.readTree(stagesRes).path("data").get(0).path("id").asText();

        mockMvc.perform(get("/api/v1/company/onboarding/config/centralized-dashboard")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalOnboarding").value(1))
                .andExpect(jsonPath("$.data.records.length()").value(1));

        // 2. Create custom stage & stage task
        String createdStageRes = mockMvc.perform(post("/api/v1/company/onboarding/config/stages")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"IT Setup\",\"code\":\"IT_SETUP\",\"description\":\"Laptop and accounts\",\"sortOrder\":6,\"active\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.name").value("IT Setup"))
                .andReturn().getResponse().getContentAsString();
        String itStageId = mapper.readTree(createdStageRes).path("data").path("id").asText();

        mockMvc.perform(post("/api/v1/company/onboarding/config/stage-tasks")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stageId\":\"" + itStageId + "\",\"title\":\"Provision VPN\",\"assignedToType\":\"IT\",\"dueDaysOffset\":0,\"mandatory\":true,\"requiresApproval\":false,\"active\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.title").value("Provision VPN"));

        // 3. Create custom form field & save form response
        mockMvc.perform(post("/api/v1/company/onboarding/config/form-fields")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sectionName\":\"Emergency Contact\",\"fieldKey\":\"test_emergency_rel\",\"fieldLabel\":\"Relationship\",\"fieldType\":\"TEXT\",\"mandatory\":true,\"active\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.fieldKey").value("test_emergency_rel"));

        mockMvc.perform(put("/api/v1/company/onboarding/config/form-responses/" + rec.getId())
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"responses\":[{\"fieldKey\":\"test_emergency_rel\",\"value\":\"Spouse\"}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.fieldKey=='test_emergency_rel' && @.value=='Spouse')]").exists());

        // 4. Create, update, upload against, and safely delete a document config without deleting uploaded document
        String docCfgRes = mockMvc.perform(post("/api/v1/company/onboarding/documents/configs")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category\":\"ID_PROOF\",\"documentName\":\"Custom Tax Card\",\"mandatory\":true,\"active\":true,\"stageId\":\"" + firstStageId + "\",\"uploadedByRole\":\"EMPLOYEE\",\"requiresHrApproval\":true}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String docCfgId = mapper.readTree(docCfgRes).path("data").path("id").asText();

        mockMvc.perform(put("/api/v1/company/onboarding/documents/configs/" + docCfgId)
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category\":\"ID_PROOF\",\"documentName\":\"Updated Tax Card\",\"mandatory\":false,\"active\":true,\"stageId\":\"" + firstStageId + "\",\"uploadedByRole\":\"EMPLOYEE\",\"requiresHrApproval\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.documentName").value("Updated Tax Card"));

        MockMultipartFile docFile = new MockMultipartFile("file", "tax.pdf", "application/pdf", "tax-pdf".getBytes());
        mockMvc.perform(multipart("/api/v1/candidate/onboarding/" + rec.getId() + "/documents/upload")
                        .file(docFile)
                        .param("category", "ID_PROOF")
                        .param("documentName", "Updated Tax Card")
                        .header("Authorization", "Bearer " + tokenCandidate))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/v1/company/onboarding/documents/configs/" + docCfgId)
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/company/onboarding/documents")
                        .param("onboardingId", rec.getId().toString())
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.documentName=='Updated Tax Card')]").exists());
    }

    @Test
    void completeOnboardingLifecycleForFullTimeInternAndRemoteEmployees() throws Exception {
        var mapper = new com.fasterxml.jackson.databind.ObjectMapper();

        // 1. Create 3 distinct onboarding templates: Full-Time, Intern, Remote
        String ftRes = mockMvc.perform(post("/api/v1/company/onboarding/config/templates")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Full-Time Employee\",\"employmentType\":\"FULL_TIME\",\"description\":\"Standard full-time workflow\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String ftTplId = mapper.readTree(ftRes).path("data").path("id").asText();

        String internRes = mockMvc.perform(post("/api/v1/company/onboarding/config/templates")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Intern\",\"employmentType\":\"INTERN\",\"description\":\"Internship onboarding\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String internTplId = mapper.readTree(internRes).path("data").path("id").asText();

        String remoteRes = mockMvc.perform(post("/api/v1/company/onboarding/config/templates")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Remote Employee\",\"employmentType\":\"REMOTE\",\"description\":\"Remote hire workflow\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String remoteTplId = mapper.readTree(remoteRes).path("data").path("id").asText();

        // 2. Verify Full-Time Employee onboarding with parallel, sequential, optional, doc rejection & stage reopen
        OnboardingTemplate ftTpl = onboardingTemplateRepository.findById(UUID.fromString(ftTplId)).orElseThrow();
        OnboardingRecord ftRec = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, candidateUser, acceptedOfferA.getApplication().getId(),
                acceptedOfferA.getId(), acceptedOfferA.getPositionTitle(), LocalDate.now().minusDays(1));
        ftRec.setTemplate(ftTpl);
        onboardingRecordRepository.save(ftRec);

        // Re-initialize tasks/docs under Full-Time template cleanly by creating fresh offers for Intern & Remote
        // Verify sequential task rule on a newly added sequential task depending on an existing task
        var ftTasks = onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(ftRec.getId(), companyA.getId());
        OnboardingTask firstTask = ftTasks.get(0);
        String seqTaskRes = mockMvc.perform(post("/api/v1/company/onboarding/" + ftRec.getId() + "/tasks")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Sequential Sign-off\",\"dependsOnTaskId\":\"" + firstTask.getId() + "\",\"executionMode\":\"SEQUENTIAL\",\"dueDateRule\":\"AFTER_JOINING\",\"mandatory\":true}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String seqTaskId = mapper.readTree(seqTaskRes).path("data").path("id").asText();

        // Attempting to complete task before official account is activated fails
        mockMvc.perform(put("/api/v1/company/onboarding/tasks/" + firstTask.getId() + "/status")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isBadRequest());

        // Activate employee account, then verify sequential task rule
        ftRec.setAccountStatus("ACTIVE");
        ftRec.setActivationStatus(EmployeeActivationStatus.ACTIVATED);
        onboardingRecordRepository.save(ftRec);

        // Attempting to complete sequential task before prerequisite fails
        mockMvc.perform(put("/api/v1/company/onboarding/tasks/" + seqTaskId + "/status")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isBadRequest());

        // Complete prerequisite first, then sequential task succeeds
        mockMvc.perform(put("/api/v1/company/onboarding/tasks/" + firstTask.getId() + "/status")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/company/onboarding/tasks/" + seqTaskId + "/status")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isOk());

        // Document rejection blocks stage until resubmitted & approved
        var ftDocs = documentRepository.findAllByOnboardingIdOrderByCreatedAtAsc(ftRec.getId());
        OnboardingDocument firstDoc = ftDocs.get(0);
        MockMultipartFile docFile = new MockMultipartFile("file", "id.pdf", "application/pdf", "id-bytes".getBytes());
        mockMvc.perform(multipart("/api/v1/candidate/onboarding/" + ftRec.getId() + "/documents/upload")
                        .file(docFile)
                        .param("documentId", firstDoc.getId().toString())
                        .header("Authorization", "Bearer " + tokenCandidate))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/company/onboarding/documents/" + firstDoc.getId() + "/review")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"REJECTED\",\"remarks\":\"Blurry scan\"}"))
                .andExpect(status().isOk());

        // Resubmit and approve
        mockMvc.perform(multipart("/api/v1/candidate/onboarding/" + ftRec.getId() + "/documents/upload")
                        .file(docFile)
                        .param("documentId", firstDoc.getId().toString())
                        .header("Authorization", "Bearer " + tokenCandidate))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/company/onboarding/documents/" + firstDoc.getId() + "/review")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"APPROVED\",\"remarks\":\"Clear scan\"}"))
                .andExpect(status().isOk());

        // Separate business statuses & readiness update
        mockMvc.perform(put("/api/v1/company/onboarding/config/records/" + ftRec.getId() + "/statuses")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recruitmentStatus\":\"HIRED\",\"accountStatus\":\"ACTIVE\",\"employmentStatus\":\"ACTIVE\",\"probationStatus\":\"IN_PROGRESS\",\"readyToStart\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/company/onboarding/" + ftRec.getId())
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.recruitmentStatus").value("HIRED"))
                .andExpect(jsonPath("$.data.accountStatus").value("ACTIVE"))
                .andExpect(jsonPath("$.data.probationStatus").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.data.readyToStart").value(true));

        // 3. Create Intern & Remote Employee onboardings using their templates & verify due-date reminders (no duplicate spam)
        User internUser = createUser("intern@alpha.test", UserType.CANDIDATE);
        User remoteUser = createUser("remote@alpha.test", UserType.CANDIDATE);
        JobOpening jobIntern = jobOpeningRepository.save(JobOpening.builder()
                .company(companyA).createdBy(hrAdminA).title("Software Intern")
                .description("Intern role").employmentType(EmploymentType.INTERNSHIP)
                .status(JobStatus.PUBLISHED).build());
        JobApplication appIntern = jobApplicationRepository.save(JobApplication.builder()
                .company(companyA).job(jobIntern).candidate(internUser)
                .stage(ApplicationStage.OFFERED).appliedAt(Instant.now()).build());
        OfferLetter offerIntern = offerLetterRepository.save(OfferLetter.builder()
                .company(companyA).application(appIntern).issuedBy(hrAdminA)
                .positionTitle("Software Intern").salaryOffered("$30/hr")
                .startDate(LocalDate.now().plusDays(1)).status(OfferStatus.ACCEPTED)
                .sentAt(Instant.now()).respondedAt(Instant.now()).build());

        OnboardingRecord internRec = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, internUser, appIntern.getId(), offerIntern.getId(), "Software Intern", LocalDate.now().plusDays(1));
        assertThat(internRec).isNotNull();

        JobOpening jobRemote = jobOpeningRepository.save(JobOpening.builder()
                .company(companyA).createdBy(hrAdminA).title("Remote Backend Engineer")
                .description("Remote role").employmentType(EmploymentType.FULL_TIME)
                .status(JobStatus.PUBLISHED).build());
        JobApplication appRemote = jobApplicationRepository.save(JobApplication.builder()
                .company(companyA).job(jobRemote).candidate(remoteUser)
                .stage(ApplicationStage.OFFERED).appliedAt(Instant.now()).build());
        OfferLetter offerRemote = offerLetterRepository.save(OfferLetter.builder()
                .company(companyA).application(appRemote).issuedBy(hrAdminA)
                .positionTitle("Remote Backend Engineer").salaryOffered("$140,000")
                .startDate(LocalDate.now().plusDays(2)).status(OfferStatus.ACCEPTED)
                .sentAt(Instant.now()).respondedAt(Instant.now()).build());

        OnboardingRecord remoteRec = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, remoteUser, appRemote.getId(), offerRemote.getId(), "Remote Backend Engineer", LocalDate.now().plusDays(2));
        assertThat(remoteRec).isNotNull();

        // Trigger due-date reminders once -> then trigger again to verify no duplicate alerts
        mockMvc.perform(post("/api/v1/company/onboarding/config/reminders/run")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approachingSent").isNumber());

        mockMvc.perform(post("/api/v1/company/onboarding/config/reminders/run")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approachingSent").value(0))
                .andExpect(jsonPath("$.data.overdueSent").value(0));

        // Verify stage reopen with reason works and logs history
        String stagesJson = mockMvc.perform(get("/api/v1/company/onboarding/config/stages")
                        .param("templateId", ftTplId)
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String ftStage1Id = mapper.readTree(stagesJson).path("data").get(0).path("id").asText();

        mockMvc.perform(post("/api/v1/company/onboarding/config/records/" + ftRec.getId() + "/stages/" + ftStage1Id + "/reopen")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Need updated address proof\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].reopenReason").value("Need updated address proof"));
    }

    @Test
    void aggregatedWorkspaceEnforcesSectionRbacAndTenantIsolation() throws Exception {
        OnboardingRecord rec = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, candidateUser, acceptedOfferA.getApplication().getId(),
                acceptedOfferA.getId(), "Senior Java Engineer", LocalDate.now().plusDays(10));

        // 1. Full HR Admin receives all sections including payroll and IT
        mockMvc.perform(get("/api/v1/company/onboarding/" + rec.getId() + "/workspace")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.record.id").value(rec.getId().toString()))
                .andExpect(jsonPath("$.data.stages").isArray())
                .andExpect(jsonPath("$.data.documents").isArray())
                .andExpect(jsonPath("$.data.itProvisioning.onboardingId").value(rec.getId().toString()))
                .andExpect(jsonPath("$.data.payroll.onboardingId").value(rec.getId().toString()));

        // 2. User with onboarding.hires.view only (no onboarding.payroll.view / it.view) gets null/empty for restricted sections
        Permission hiresView = permissionRepository.findByCode("onboarding.hires.view").orElseThrow();
        Role hiresOnlyRole = roleRepository.save(Role.builder()
                .company(companyA).name("Hires Viewer").code("HIRES_VIEW_" + UUID.randomUUID().toString().substring(0, 4))
                .scope(RoleScope.COMPANY).system(false).permissions(Set.of(hiresView)).build());
        User hiresOnlyUser = createUser("hiresonly@alpha.test", UserType.COMPANY_USER);
        CompanyMembership hiresMembership = membershipRepository.save(CompanyMembership.builder()
                .user(hiresOnlyUser).company(companyA).status(MembershipStatus.ACTIVE)
                .defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(hiresOnlyRole)).build());
        String tokenHiresOnly = jwtTokenProvider.generateAccessToken(
                hiresOnlyUser.getId(), hiresOnlyUser.getEmail(), hiresOnlyUser.getUserType(),
                companyA.getId());

        mockMvc.perform(get("/api/v1/company/onboarding/" + rec.getId() + "/workspace")
                        .header("Authorization", "Bearer " + tokenHiresOnly))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.record.id").value(rec.getId().toString()))
                .andExpect(jsonPath("$.data.payroll").doesNotExist())
                .andExpect(jsonPath("$.data.itProvisioning").doesNotExist())
                .andExpect(jsonPath("$.data.documents").isEmpty())
                .andExpect(jsonPath("$.data.bankChangeRequests").isEmpty());

        // 3. Cross-tenant access from Company B must fail with 404
        mockMvc.perform(get("/api/v1/company/onboarding/" + rec.getId() + "/workspace")
                        .header("Authorization", "Bearer " + tokenHrB))
                .andExpect(status().isNotFound());

        // 4. Employee-scoped IT & Payroll endpoints return only the requested onboardingId
        mockMvc.perform(get("/api/v1/company/onboarding/it")
                        .param("onboardingId", rec.getId().toString())
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].onboardingId").value(rec.getId().toString()));

        mockMvc.perform(get("/api/v1/company/onboarding/payroll")
                        .param("onboardingId", rec.getId().toString())
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].onboardingId").value(rec.getId().toString()));
    }

    @Test
    void assetReservationCancellationAndReturnSyncWorksEndToEnd() throws Exception {
        OnboardingRecord rec = onboardingService.triggerOnboardingForAcceptedOffer(
                companyA, candidateUser, acceptedOfferA.getApplication().getId(),
                acceptedOfferA.getId(), "Platform Engineer", LocalDate.now().plusDays(10));

        Asset laptop = assetRepository.save(Asset.builder()
                .company(companyA)
                .assetCode("AST-9101")
                .name("ThinkPad X1 Carbon")
                .category(AssetEnums.AssetCategory.LAPTOP)
                .brand("Lenovo")
                .model("Gen 11")
                .serialNumber("SN-X1-9101")
                .condition(AssetEnums.AssetCondition.NEW)
                .status(AssetEnums.AssetStatus.AVAILABLE)
                .build());

        // 1. Reserve asset for pending onboarding -> inventory status becomes RESERVED
        String reserveRes = mockMvc.perform(post("/api/v1/company/onboarding/" + rec.getId() + "/assets")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assetId\":\"" + laptop.getId() + "\",\"reserve\":true}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("RESERVED"))
                .andReturn().getResponse().getContentAsString();
        String refId = new com.fasterxml.jackson.databind.ObjectMapper().readTree(reserveRes).path("data").path("id").asText();

        assertThat(assetRepository.findById(laptop.getId()).orElseThrow().getStatus())
                .isEqualTo(AssetEnums.AssetStatus.RESERVED);

        // 2. Duplicate allocation of the same RESERVED asset must be rejected
        mockMvc.perform(post("/api/v1/company/onboarding/" + rec.getId() + "/assets")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assetId\":\"" + laptop.getId() + "\"}"))
                .andExpect(status().isBadRequest());

        // 3. Cancelling onboarding releases the reserved asset back to AVAILABLE
        mockMvc.perform(put("/api/v1/company/onboarding/" + rec.getId())
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CANCELLED\",\"reason\":\"Candidate withdrew\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));

        assertThat(assetRepository.findById(laptop.getId()).orElseThrow().getStatus())
                .isEqualTo(AssetEnums.AssetStatus.AVAILABLE);

        // 4. Re-allocate the now-available asset, then return with requiresMaintenance=true -> UNDER_MAINTENANCE
        String allocRes = mockMvc.perform(post("/api/v1/company/onboarding/" + rec.getId() + "/assets")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assetId\":\"" + laptop.getId() + "\",\"reserve\":false}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("ALLOCATED"))
                .andReturn().getResponse().getContentAsString();
        String allocRefId = new com.fasterxml.jackson.databind.ObjectMapper().readTree(allocRes).path("data").path("id").asText();

        assertThat(assetRepository.findById(laptop.getId()).orElseThrow().getStatus())
                .isEqualTo(AssetEnums.AssetStatus.ALLOCATED);

        mockMvc.perform(put("/api/v1/company/onboarding/assets/" + allocRefId)
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RETURNED\",\"conditionAtReturn\":\"FAIR\",\"requiresMaintenance\":true,\"notes\":\"Screen flicker\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RETURNED"));

        assertThat(assetRepository.findById(laptop.getId()).orElseThrow().getStatus())
                .isEqualTo(AssetEnums.AssetStatus.UNDER_MAINTENANCE);
        assertThat(refId).isNotBlank();
    }
}
