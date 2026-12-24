package com.enterprise.platform.offboarding.service;

import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.offboarding.model.OffboardingCase;
import com.enterprise.platform.offboarding.model.OffboardingNotification;
import com.enterprise.platform.offboarding.repo.OffboardingNotificationRepository;
import com.enterprise.platform.user.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class OffboardingNotificationService {

    private final OffboardingNotificationRepository notificationRepository;
    private final CompanyMembershipRepository membershipRepository;

    @Transactional
    public void notifyUser(Company company, OffboardingCase obCase, User recipient, String type, String title, String message) {
        if (recipient == null) return;
        notificationRepository.save(OffboardingNotification.builder()
                .company(company)
                .offboardingCase(obCase)
                .recipientUser(recipient)
                .notificationType(type)
                .title(title)
                .message(message)
                .read(false)
                .build());
        log.info("OFFBOARDING_NOTIFICATION type={} recipient={} caseId={} title={}",
                type, recipient.getEmail(), obCase != null ? obCase.getId() : null, title);
    }

    @Transactional
    public void notifyRoles(Company company, OffboardingCase obCase, Set<String> roleCodes, String type, String title, String message) {
        List<CompanyMembership> members = membershipRepository.findAllByCompanyId(company.getId());
        Set<UUID> notifiedUsers = new HashSet<>();
        for (CompanyMembership m : members) {
            if (m.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(m.getEmploymentStatus())) continue;
            boolean hasRole = m.getRoles().stream().anyMatch(r -> roleCodes.contains(r.getCode()));
            if (hasRole && notifiedUsers.add(m.getUser().getId())) {
                notifyUser(company, obCase, m.getUser(), type, title, message);
            }
        }
    }
}
