package com.enterprise.platform.hiring.candidates;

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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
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
class CandidatesSubmoduleIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private CompanyMembershipRepository membershipRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PermissionRepository permissionRepository;
    @Autowired private ModuleRepository moduleRepository;
    @Autowired private CompanyModuleRepository companyModuleRepository;
    @Autowired private JobOpeningRepository jobOpeningRepository;
    @Autowired private CandidateRepository candidateRepository;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private Company companyA;
    private Company companyB;
    private User hrA;
    private User restrictedA;
    private User hrB;
    private JobOpening job1;
    private JobOpening job2;
    private String tokenHrA;
    private String tokenRestrictedA;
    private String tokenHrB;

    @BeforeEach
    void setUp() {
        companyA = companyRepository.save(Company.builder()
                .name("Talent Co A").slug("talent-a-" + UUID.randomUUID().toString().substring(0, 6))
                .status(CompanyStatus.ACTIVE).build());
        companyB = companyRepository.save(Company.builder()
                .name("Talent Co B").slug("talent-b-" + UUID.randomUUID().toString().substring(0, 6))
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

        Set<Permission> jobsOnlyPerms = new HashSet<>(permissionRepository.findAll().stream()
                .filter(p -> "hiring.jobs.view".equals(p.getCode())).toList());
        Role restrictedRole = roleRepository.save(Role.builder()
                .company(companyA).name("Restricted").code("RESTRICTED")
                .scope(RoleScope.COMPANY).system(false).permissions(jobsOnlyPerms).build());

        hrA = createUser("hr-cand@a.test");
        restrictedA = createUser("rest-cand@a.test");
        hrB = createUser("hr-cand@b.test");

        membershipRepository.save(CompanyMembership.builder()
                .user(hrA).company(companyA).status(MembershipStatus.ACTIVE).defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(hrRoleA)).build());
        membershipRepository.save(CompanyMembership.builder()
                .user(restrictedA).company(companyA).status(MembershipStatus.ACTIVE).defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(restrictedRole)).build());
        membershipRepository.save(CompanyMembership.builder()
                .user(hrB).company(companyB).status(MembershipStatus.ACTIVE).defaultCompany(true).joinedAt(Instant.now()).roles(Set.of(hrRoleB)).build());

        job1 = jobOpeningRepository.save(JobOpening.builder()
                .company(companyA).createdBy(hrA).title("Java Backend Developer")
                .description("Build Spring Boot services").requiredSkills("Java, Spring Boot, PostgreSQL")
                .employmentType(EmploymentType.FULL_TIME).status(JobStatus.PUBLISHED).build());
        job2 = jobOpeningRepository.save(JobOpening.builder()
                .company(companyA).createdBy(hrA).title("Platform Engineer")
                .description("Cloud and Docker").requiredSkills("Java, Docker, AWS")
                .employmentType(EmploymentType.FULL_TIME).status(JobStatus.PUBLISHED).build());

        tokenHrA = jwtTokenProvider.generateAccessToken(hrA.getId(), hrA.getEmail(), hrA.getUserType(), companyA.getId());
        tokenRestrictedA = jwtTokenProvider.generateAccessToken(restrictedA.getId(), restrictedA.getEmail(), restrictedA.getUserType(), companyA.getId());
        tokenHrB = jwtTokenProvider.generateAccessToken(hrB.getId(), hrB.getEmail(), hrB.getUserType(), companyB.getId());
    }

    private User createUser(String email) {
        return userRepository.save(User.builder()
                .email(email).passwordHash(passwordEncoder.encode("Pass@123!"))
                .fullName(email).userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).emailVerified(true).build());
    }

    @Test
    void resumeParseCreateMultiJobAssociationTalentPoolAndIsolation() throws Exception {
        // 1. RBAC check
        mockMvc.perform(get("/api/v1/hiring/candidates")
                        .header("Authorization", "Bearer " + tokenRestrictedA))
                .andExpect(status().isForbidden());

        // 2. Parse resume
        String resumeContent = "Alice Developer\nalice.dev@example.com\n+1 555-234-5678\n5 years of experience\nSkills: Java, Spring Boot, PostgreSQL, Docker\nEducation: B.Tech Computer Science\nNotice Period: 30 days";
        MockMultipartFile resumeFile = new MockMultipartFile("file", "alice_resume.txt", "text/plain", resumeContent.getBytes(StandardCharsets.UTF_8));
        String parseRes = mockMvc.perform(multipart("/api/v1/hiring/candidates/parse-resume")
                        .file(resumeFile)
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("alice.dev@example.com"))
                .andReturn().getResponse().getContentAsString();
        String token = objectMapper.readTree(parseRes).path("data").path("stagedResumeToken").asText();

        // 3. Create candidate with staged resume, projects, and custom fields
        String createRes = mockMvc.perform(post("/api/v1/hiring/candidates")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Alice Developer\",\"email\":\"alice.dev@example.com\",\"totalExperienceYears\":5,\"skillsSummary\":\"Java, Spring Boot, PostgreSQL\",\"stagedResumeToken\":\"" + token + "\",\"customFields\":{\"GitHub\":\"https://github.com/alice\"},\"projects\":[{\"title\":\"ERP Core\",\"role\":\"Lead Backend\",\"techStack\":\"Java, Spring Boot\",\"duration\":\"1 year\"}]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.hasResume").value(true))
                .andExpect(jsonPath("$.data.customFields.GitHub").value("https://github.com/alice"))
                .andReturn().getResponse().getContentAsString();
        String candId = objectMapper.readTree(createRes).path("data").path("id").asText();

        mockMvc.perform(get("/api/v1/hiring/candidates/" + candId)
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.projects[0].title").value("ERP Core"))
                .andExpect(jsonPath("$.data.candidate.customFields.GitHub").value("https://github.com/alice"));

        // 4. Associate candidate with TWO jobs -> 2 independent applications, 1 candidate record
        mockMvc.perform(post("/api/v1/hiring/candidates/" + candId + "/associate-job")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jobId\":\"" + job1.getId() + "\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/v1/hiring/candidates/" + candId + "/associate-job")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jobId\":\"" + job2.getId() + "\"}"))
                .andExpect(status().isCreated());
        assertThat(candidateRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyA.getId())).hasSize(1);

        // 5. Talent pool + AI match
        String poolRes = mockMvc.perform(post("/api/v1/hiring/candidates/talent-pools")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Java Developers\",\"specialization\":\"Backend\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String poolId = objectMapper.readTree(poolRes).path("data").path("id").asText();

        mockMvc.perform(post("/api/v1/hiring/candidates/talent-pools/" + poolId + "/candidates/" + candId)
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/hiring/candidates/talent-pool-match")
                        .param("jobId", job1.getId().toString())
                        .param("talentPoolId", poolId)
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].candidateId").value(candId));

        // 6. Tenant B cannot see Company A's candidate
        mockMvc.perform(get("/api/v1/hiring/candidates/" + candId)
                        .header("Authorization", "Bearer " + tokenHrB))
                .andExpect(status().isNotFound());
    }

    @Test
    void bulkImportPartialSuccessWithDuplicatesAndInvalidRows() throws Exception {
        String csv = "Full Name,Email,Phone,Total Experience,Skills\n"
                + "Bob Valid,bob@example.com,+15551112222,4,Java\n"
                + "Bad Email,not-an-email,+15551113333,abc,Python\n"
                + "Bob Dup,bob@example.com,+15551112222,4,Java\n";
        MockMultipartFile file = new MockMultipartFile("file", "import.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8));

        String upRes = mockMvc.perform(multipart("/api/v1/hiring/candidates/import/upload")
                        .file(file)
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalRows").value(3))
                .andReturn().getResponse().getContentAsString();
        JsonNode upNode = objectMapper.readTree(upRes).path("data");
        String jobId = upNode.path("importJobId").asText();

        mockMvc.perform(post("/api/v1/hiring/candidates/import/" + jobId + "/validate")
                        .header("Authorization", "Bearer " + tokenHrA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"columnMapping\":{\"Full Name\":\"fullName\",\"Email\":\"email\",\"Phone\":\"phone\",\"Total Experience\":\"totalExperienceYears\",\"Skills\":\"skillsSummary\"}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.validRows").value(1))
                .andExpect(jsonPath("$.data.invalidRows").value(1))
                .andExpect(jsonPath("$.data.duplicateRows").value(1));

        mockMvc.perform(post("/api/v1/hiring/candidates/import/" + jobId + "/execute")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.importedRows").value(1))
                .andExpect(jsonPath("$.data.status").value("PARTIAL"));

        mockMvc.perform(get("/api/v1/hiring/candidates/import/" + jobId + "/errors")
                        .header("Authorization", "Bearer " + tokenHrA))
                .andExpect(status().isOk());
    }

    @Test
    void candidatePortalResumeUploadAutoFillsProfileFields() throws Exception {
        User candUser = userRepository.save(User.builder()
                .email("portal.cand@example.com")
                .passwordHash(passwordEncoder.encode("Pass@123!"))
                .fullName("Portal Candidate")
                .userType(UserType.CANDIDATE)
                .status(UserStatus.ACTIVE)
                .emailVerified(true)
                .build());
        String candToken = jwtTokenProvider.generateAccessToken(candUser.getId(), candUser.getEmail(), candUser.getUserType(), null);

        String resumeContent = "Portal Candidate\nportal.cand@example.com\n+1 555-777-8888\n"
                + "Current Role: Senior Java Engineer\nCurrent Company: Acme Tech\n"
                + "6 years of experience\nSkills: Java, Spring Boot, React\n"
                + "Education: B.Tech Computer Science\nNotice Period: 30 days\nLocation: Bengaluru\n";
        MockMultipartFile resumeFile = new MockMultipartFile("file", "portal_resume.pdf", "application/pdf",
                resumeContent.getBytes(StandardCharsets.UTF_8));

        mockMvc.perform(multipart("/api/v1/candidate/profile/resume")
                        .file(resumeFile)
                        .header("Authorization", "Bearer " + candToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasUploadedResume").value(true))
                .andExpect(jsonPath("$.data.currentDesignation").value("Senior Java Engineer"))
                .andExpect(jsonPath("$.data.currentCompany").value("Acme Tech"))
                .andExpect(jsonPath("$.data.experienceYears").value(6))
                .andExpect(jsonPath("$.data.noticePeriod").value("30 days"));
    }
}
