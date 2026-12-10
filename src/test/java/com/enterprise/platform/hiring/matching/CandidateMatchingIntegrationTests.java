package com.enterprise.platform.hiring.matching;

import com.enterprise.platform.company.*;
import com.enterprise.platform.hiring.*;
import com.enterprise.platform.modulemanagement.CompanyModule;
import com.enterprise.platform.modulemanagement.CompanyModuleRepository;
import com.enterprise.platform.modulemanagement.Module;
import com.enterprise.platform.modulemanagement.ModuleRepository;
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
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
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
class CandidateMatchingIntegrationTests {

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
    @Autowired private CandidateProfileRepository candidateProfileRepository;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private Company companyA;
    private Company companyB;
    private User hrA;
    private User restrictedA;
    private User hrB;
    private JobOpening jobA;
    private String tokenHrA;
    private String tokenRestrictedA;
    private String tokenHrB;

    @BeforeEach
    void setUp() {
        companyA = companyRepository.save(Company.builder()
                .name("Match Corp A").slug("match-a-" + UUID.randomUUID().toString().substring(0, 6))
                .status(CompanyStatus.ACTIVE).build());
        companyB = companyRepository.save(Company.builder()
                .name("Match Corp B").slug("match-b-" + UUID.randomUUID().toString().substring(0, 6))
                .status(CompanyStatus.ACTIVE).build());

        Module hiringMod = moduleRepository.findByCode("HIRING").orElseThrow();
        companyModuleRepository.save(CompanyModule.builder()
                .company(companyA).module(hiringMod).enabled(true).assignedAt(Instant.now()).build());
        companyModuleRepository.save(CompanyModule.builder()
                .company(companyB).module(hiringMod).enabled(true).assignedAt(Instant.now()).build());

        Set<Permission> hiringPerms = new HashSet<>(permissionRepository.findAll().stream()
                .filter(p -> "HIRING".equals(p.getCategory())).toList());
        Role hrRoleA = roleRepository.save(Role.builder()
                .company(companyA).name("HR A").code("HR_A")
                .scope(RoleScope.COMPANY).system(false).permissions(hiringPerms).build());
        Role hrRoleB = roleRepository.save(Role.builder()
                .company(companyB).name("HR B").code("HR_B")
                .scope(RoleScope.COMPANY).system(false).permissions(hiringPerms).build());

        Set<Permission> basicPerms = new HashSet<>(permissionRepository.findAll().stream()
                .filter(p -> "hiring.jobs.view".equals(p.getCode())).toList());
        Role restrictedRoleA = roleRepository.save(Role.builder()
                .company(companyA).name("Restricted").code("RESTRICTED")
                .scope(RoleScope.COMPANY).system(false).permissions(basicPerms).build());

        hrA = createUser("hra-match@a.test", UserType.COMPANY_USER);
        restrictedA = createUser("rest-match@a.test", UserType.COMPANY_USER);
        hrB = createUser("hrb-match@b.test", UserType.COMPANY_USER);

        membershipRepository.save(CompanyMembership.builder()
                .user(hrA).company(companyA).status(MembershipStatus.ACTIVE)
                .defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(hrRoleA)).build());
        membershipRepository.save(CompanyMembership.builder()
                .user(restrictedA).company(companyA).status(MembershipStatus.ACTIVE)
                .defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(restrictedRoleA)).build());
        membershipRepository.save(CompanyMembership.builder()
                .user(hrB).company(companyB).status(MembershipStatus.ACTIVE)
                .defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(hrRoleB)).build());

        jobA = jobOpeningRepository.save(JobOpening.builder()
                .company(companyA).createdBy(hrA)
                .title("Senior Backend Engineer")
                .description("Build scalable microservices and REST APIs.")
                .requiredSkills("Java, Spring Boot, PostgreSQL, Docker")
                .requirements("Strong knowledge of microservices and CI/CD")
                .responsibilities("Design backend services, optimize PostgreSQL queries, mentor junior engineers")
                .educationalQualifications("B.Tech or Bachelor in Computer Science")
                .experienceRequirements("4+ years")
                .salaryRange("120000 - 160000")
                .employmentType(EmploymentType.FULL_TIME)
                .status(JobStatus.PUBLISHED).build());

        // Candidate 1: Strong match
        User cand1 = createUser("strong@cand.test", UserType.CANDIDATE);
        candidateProfileRepository.save(CandidateProfile.builder()
                .user(cand1)
                .currentDesignation("Senior Java Developer")
                .primarySkills("Java, Spring Boot, PostgreSQL")
                .skills("Docker, REST API, Microservices")
                .experienceYears(6).relevantExperienceYears(5)
                .educationalQualification("B.Tech Computer Science")
                .expectedCtc(145000.0).ctcNegotiable(true)
                .noticePeriod("15 days").noticePeriodDays(15)
                .summary("Built and architected Spring Boot microservices with PostgreSQL and Docker.")
                .build());
        jobApplicationRepository.save(JobApplication.builder()
                .company(companyA).job(jobA).candidate(cand1)
                .stage(ApplicationStage.APPLIED)
                .coverLetter("Developed distributed backend services and optimized SQL queries.")
                .appliedAt(Instant.now()).build());

        // Candidate 2: Partial / Missing resume
        User cand2 = createUser("sparse@cand.test", UserType.CANDIDATE);
        jobApplicationRepository.save(JobApplication.builder()
                .company(companyA).job(jobA).candidate(cand2)
                .stage(ApplicationStage.APPLIED)
                .appliedAt(Instant.now()).build());

        tokenHrA = jwtTokenProvider.generateAccessToken(hrA.getId(), hrA.getEmail(), hrA.getUserType(), companyA.getId());
        tokenRestrictedA = jwtTokenProvider.generateAccessToken(restrictedA.getId(), restrictedA.getEmail(), restrictedA.getUserType(), companyA.getId());
        tokenHrB = jwtTokenProvider.generateAccessToken(hrB.getId(), hrB.getEmail(), hrB.getUserType(), companyB.getId());
    }

    private User createUser(String email, UserType type) {
        return userRepository.save(User.builder()
                .email(email).passwordHash(passwordEncoder.encode("Pass@123!"))
                .fullName(email).userType(type).status(UserStatus.ACTIVE).emailVerified(true).build());
    }

    @Test
    void matchingWorkflowDuplicatePreventionComparisonOverrideAndTenantIsolation() throws Exception {
        // 1. Restricted user denied
        mockMvc.perform(get("/api/v1/hiring/matching/jobs")
                        .header("Authorization", "Bearer " + tokenRestrictedA))
                .andExpect(status().isForbidden());

        // 2. Job selection list shows 2 applicants, NOT_ANALYZED
        mockMvc.perform(get("/api/v1/hiring/matching/jobs")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].applicantCount").value(2))
                .andExpect(jsonPath("$.data[0].analysisStatus").value("NOT_ANALYZED"));

        // 3. Run analysis
        String res = mockMvc.perform(post("/api/v1/hiring/matching/jobs/" + jobA.getId() + "/analyze")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.run.runVersion").value(1))
                .andExpect(jsonPath("$.data.matches.length()").value(2))
                .andReturn().getResponse().getContentAsString();

        JsonNode root = objectMapper.readTree(res).path("data");
        String match1Id = root.path("matches").get(0).path("id").asText();
        String match2Id = root.path("matches").get(1).path("id").asText();
        double score1 = root.path("matches").get(0).path("overallScore").asDouble();
        double score2 = root.path("matches").get(1).path("overallScore").asDouble();
        assertThat(score1).isGreaterThan(score2);
        assertThat(root.path("matches").get(0).path("salaryCompatibility").asText()).isEqualTo("COMPATIBLE");

        // 4. Duplicate run without forceReanalyze returns 409 Conflict
        mockMvc.perform(post("/api/v1/hiring/matching/jobs/" + jobA.getId() + "/analyze")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isConflict());

        // 5. Force re-analyze creates runVersion 2 with scoreDelta
        mockMvc.perform(post("/api/v1/hiring/matching/jobs/" + jobA.getId() + "/analyze")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"forceReanalyze\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.run.runVersion").value(2));

        // 6. Compare candidates
        mockMvc.perform(post("/api/v1/hiring/matching/compare")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"matchIds\":[\"" + match1Id + "\",\"" + match2Id + "\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));

        // 7. Override requires mandatory reason (blank -> 400, valid -> 200)
        mockMvc.perform(post("/api/v1/hiring/matching/matches/" + match2Id + "/override")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"overrideDecision\":\"SHORTLIST\",\"overrideReason\":\"\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/hiring/matching/matches/" + match2Id + "/override")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"overrideDecision\":\"SHORTLIST\",\"overrideReason\":\"Strong referral from engineering lead\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.overrideDecision").value("SHORTLIST"));

        // 8. HR Action: Move candidate 1 to SCREENING
        mockMvc.perform(put("/api/v1/hiring/matching/matches/" + match1Id + "/actions")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"targetStage\":\"SCREENING\",\"internalNotes\":\"Top backend fit\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.currentAtsStage").value("SCREENING"));

        // 9. Tenant B cannot access Tenant A's job results
        mockMvc.perform(get("/api/v1/hiring/matching/jobs/" + jobA.getId() + "/results")
                        .header("Authorization", "Bearer " + tokenHrB))
                .andExpect(status().isNotFound());
    }
}
