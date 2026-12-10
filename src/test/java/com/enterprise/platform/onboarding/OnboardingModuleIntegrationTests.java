package com.enterprise.platform.onboarding;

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

        // Complete critical tasks & tasks requiring approval via REST API
        com.enterprise.platform.tenant.TenantContext.setCompanyId(companyA.getId());
        try {
            for (OnboardingTaskResponse t : onboardingService.listAllTasks(rec.getId(), null, null)) {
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
        } finally {
            com.enterprise.platform.tenant.TenantContext.clear();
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

        // 3. HR allocates laptop & candidate acknowledges receipt -> Hardware task becomes COMPLETED
        String assetRes = mockMvc.perform(post("/api/v1/company/onboarding/" + rec.getId() + "/assets")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"assetType\":\"LAPTOP\",\"assetName\":\"MacBook Pro 14\",\"assetTag\":\"MBP-001\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String assetId = new com.fasterxml.jackson.databind.ObjectMapper().readTree(assetRes).path("data").path("id").asText();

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
}
