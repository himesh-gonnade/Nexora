package com.enterprise.platform;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.authentication.AuthService;
import com.enterprise.platform.authentication.RefreshTokenRepository;
import com.enterprise.platform.authentication.dto.ChangePasswordRequest;
import com.enterprise.platform.company.*;
import com.enterprise.platform.config.JwtProperties;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.*;
import com.enterprise.platform.hiring.candidates.CandidateRepository;
import com.enterprise.platform.hiring.candidates.CandidateResumeRepository;
import com.enterprise.platform.hiring.dto.HiringDtos.OfferResponse;
import com.enterprise.platform.onboarding.OnboardingRecord;
import com.enterprise.platform.onboarding.OnboardingRecordRepository;
import com.enterprise.platform.onboarding.OnboardingService;
import com.enterprise.platform.onboarding.OnboardingStatus;
import com.enterprise.platform.security.CustomUserDetailsService;
import com.enterprise.platform.security.JwtTokenProvider;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.workforce.repo.WfAttendancePolicyRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OfferAndPasswordEnhancementsUnitTests {

    @Mock private JobOpeningRepository jobOpeningRepository;
    @Mock private CandidateProfileRepository candidateProfileRepository;
    @Mock private JobApplicationRepository applicationRepository;
    @Mock private InterviewRepository interviewRepository;
    @Mock private OfferLetterRepository offerLetterRepository;
    @Mock private CompanyRepository companyRepository;
    @Mock private CompanyMembershipRepository membershipRepository;
    @Mock private DepartmentRepository departmentRepository;
    @Mock private UserRepository userRepository;
    @Mock private OnboardingService onboardingService;
    @Mock private OnboardingRecordRepository onboardingRecordRepository;
    @Mock private CandidateRepository candidateRepository;
    @Mock private CandidateResumeRepository candidateResumeRepository;
    @Mock private WfAttendancePolicyRepository attendancePolicyRepository;
    @Mock private AuditService auditService;
    @Mock private CandidateNotificationService candidateNotificationService;
    @Mock private EntityManager entityManager;

    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private EmployeeActivationTokenRepository activationTokenRepository;
    @Mock private JwtTokenProvider jwtTokenProvider;
    @Mock private JwtProperties jwtProperties;
    @Mock private CustomUserDetailsService userDetailsService;

    private PasswordEncoder passwordEncoder;
    private HiringService hiringService;
    private AuthService authService;

    private User candidateUser;
    private UserPrincipal candidatePrincipal;
    private Company companyA;
    private Company companyB;
    private OfferLetter offerA;
    private OfferLetter offerB;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        hiringService = new HiringService(
                jobOpeningRepository, candidateProfileRepository, applicationRepository,
                interviewRepository, offerLetterRepository, companyRepository,
                membershipRepository, departmentRepository, userRepository,
                onboardingService, onboardingRecordRepository, candidateRepository,
                candidateResumeRepository, attendancePolicyRepository, auditService,
                candidateNotificationService, entityManager
        );
        authService = new AuthService(
                userRepository, membershipRepository, refreshTokenRepository,
                activationTokenRepository, onboardingRecordRepository, passwordEncoder,
                jwtTokenProvider, jwtProperties, userDetailsService, auditService
        );

        candidateUser = User.builder()
                .email("candidate@nexora.test")
                .passwordHash(passwordEncoder.encode("OldPass@123"))
                .fullName("Jane Candidate")
                .userType(UserType.CANDIDATE)
                .status(UserStatus.ACTIVE)
                .build();
        candidateUser.setId(UUID.randomUUID());
        candidatePrincipal = new UserPrincipal(candidateUser, null, Set.of(), Set.of(), List.of());

        companyA = Company.builder().name("Company A").slug("comp-a").status(CompanyStatus.ACTIVE).build();
        companyA.setId(UUID.randomUUID());
        companyB = Company.builder().name("Company B").slug("comp-b").status(CompanyStatus.ACTIVE).build();
        companyB.setId(UUID.randomUUID());

        JobOpening jobA = JobOpening.builder().company(companyA).title("Backend Engineer").pipelineStages("[]").build();
        jobA.setId(UUID.randomUUID());
        JobOpening jobB = JobOpening.builder().company(companyB).title("Senior Engineer").pipelineStages("[]").build();
        jobB.setId(UUID.randomUUID());

        JobApplication appA = JobApplication.builder().company(companyA).job(jobA).candidate(candidateUser).stage(ApplicationStage.OFFERED).build();
        appA.setId(UUID.randomUUID());
        JobApplication appB = JobApplication.builder().company(companyB).job(jobB).candidate(candidateUser).stage(ApplicationStage.OFFERED).build();
        appB.setId(UUID.randomUUID());

        User issuer = User.builder().email("hr@nexora.test").fullName("HR").userType(UserType.COMPANY_USER).status(UserStatus.ACTIVE).build();
        issuer.setId(UUID.randomUUID());

        offerA = OfferLetter.builder().company(companyA).application(appA).issuedBy(issuer)
                .positionTitle("Backend Engineer").salaryOffered("10 LPA").startDate(LocalDate.of(2026, 2, 1))
                .status(OfferStatus.ACCEPTED).sentAt(Instant.now()).build();
        offerA.setId(UUID.randomUUID());

        offerB = OfferLetter.builder().company(companyB).application(appB).issuedBy(issuer)
                .positionTitle("Senior Engineer").salaryOffered("15 LPA").startDate(LocalDate.of(2027, 2, 1))
                .status(OfferStatus.PENDING).sentAt(Instant.now()).build();
        offerB.setId(UUID.randomUUID());
    }

    @Test
    void candidateCannotAcceptOfferBWhileActiveInCompanyA() {
        CompanyMembership activeMemA = CompanyMembership.builder()
                .company(companyA).user(candidateUser).status(MembershipStatus.ACTIVE)
                .employmentStatus("ACTIVE").sourceOfferId(offerA.getId()).build();

        when(offerLetterRepository.findById(offerB.getId())).thenReturn(Optional.of(offerB));
        when(userRepository.findByIdForUpdate(candidateUser.getId())).thenReturn(Optional.of(candidateUser));
        when(offerLetterRepository.findAllByApplicationCandidateIdOrderBySentAtDesc(candidateUser.getId()))
                .thenReturn(List.of(offerB, offerA));
        when(membershipRepository.findBySourceOfferId(offerA.getId())).thenReturn(Optional.of(activeMemA));

        assertThatThrownBy(() -> hiringService.respondToOffer(offerB.getId(), OfferStatus.ACCEPTED, null, candidatePrincipal))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Company A");
    }

    @Test
    void candidateCanAcceptOfferBAfterCompletingOffboardingFromCompanyA() {
        CompanyMembership exitedMemA = CompanyMembership.builder()
                .company(companyA).user(candidateUser).status(MembershipStatus.INACTIVE)
                .employmentStatus("EXITED").sourceOfferId(offerA.getId()).build();

        when(offerLetterRepository.findById(offerB.getId())).thenReturn(Optional.of(offerB));
        when(userRepository.findByIdForUpdate(candidateUser.getId())).thenReturn(Optional.of(candidateUser));
        when(offerLetterRepository.findAllByApplicationCandidateIdOrderBySentAtDesc(candidateUser.getId()))
                .thenReturn(List.of(offerB, offerA));
        when(membershipRepository.findBySourceOfferId(offerA.getId())).thenReturn(Optional.of(exitedMemA));
        when(offerLetterRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(applicationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(offerLetterRepository.findAllByCompanyIdAndApplicationCandidateIdAndStatusAndIdNot(any(), any(), any(), any()))
                .thenReturn(List.of());

        OfferResponse resp = hiringService.respondToOffer(offerB.getId(), OfferStatus.ACCEPTED, null, candidatePrincipal);
        assertThat(resp.getStatus()).isEqualTo(OfferStatus.ACCEPTED);
        // Historical offer A remains ACCEPTED
        assertThat(offerA.getStatus()).isEqualTo(OfferStatus.ACCEPTED);
    }

    @Test
    void listCandidateOffersMarksExitedOfferInactiveAndAllowsPendingOffer() {
        CompanyMembership exitedMemA = CompanyMembership.builder()
                .company(companyA).user(candidateUser).status(MembershipStatus.INACTIVE)
                .employmentStatus("EXITED").sourceOfferId(offerA.getId()).build();

        when(offerLetterRepository.findAllByApplicationCandidateIdOrderBySentAtDesc(candidateUser.getId()))
                .thenReturn(List.of(offerB, offerA));
        when(membershipRepository.findBySourceOfferId(offerA.getId())).thenReturn(Optional.of(exitedMemA));

        List<OfferResponse> offers = hiringService.listCandidateOffers(candidatePrincipal);
        assertThat(offers).hasSize(2);
        OfferResponse bDto = offers.stream().filter(o -> o.getId().equals(offerB.getId())).findFirst().orElseThrow();
        OfferResponse aDto = offers.stream().filter(o -> o.getId().equals(offerA.getId())).findFirst().orElseThrow();
        assertThat(bDto.isBlockedByOtherActiveOffer()).isFalse();
        assertThat(aDto.isActiveAcceptedOffer()).isFalse();
    }

    @Test
    void changePasswordValidatesAndRevokesRefreshTokens() {
        when(userRepository.findById(candidateUser.getId())).thenReturn(Optional.of(candidateUser));

        // Wrong current password
        assertThatThrownBy(() -> authService.changePassword(candidatePrincipal,
                new ChangePasswordRequest("Wrong@123", "NewPass@123", "NewPass@123"), "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Current password is incorrect");

        // Same password rejected
        assertThatThrownBy(() -> authService.changePassword(candidatePrincipal,
                new ChangePasswordRequest("OldPass@123", "OldPass@123", "OldPass@123"), "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("different");

        // Weak password rejected
        assertThatThrownBy(() -> authService.changePassword(candidatePrincipal,
                new ChangePasswordRequest("OldPass@123", "weakpass", "weakpass"), "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("uppercase");

        // Valid change succeeds, encodes password, and revokes tokens
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        authService.changePassword(candidatePrincipal,
                new ChangePasswordRequest("OldPass@123", "NewStrong@456", "NewStrong@456"), "127.0.0.1");

        assertThat(passwordEncoder.matches("NewStrong@456", candidateUser.getPasswordHash())).isTrue();
        assertThat(candidateUser.getUserType()).isEqualTo(UserType.CANDIDATE);
        verify(refreshTokenRepository, times(1)).revokeAllForUser(candidateUser.getId());
        verify(auditService, times(1)).log(isNull(), eq(candidateUser.getId()), eq(candidateUser.getEmail()),
                eq("PASSWORD_CHANGED"), eq("USER"), eq(candidateUser.getId().toString()), anyString(), eq("127.0.0.1"));
    }
}
