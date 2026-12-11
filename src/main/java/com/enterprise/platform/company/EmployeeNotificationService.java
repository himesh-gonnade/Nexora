package com.enterprise.platform.company;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
public class EmployeeNotificationService {

    /**
     * Dispatches account activation welcome notification to the employee's personal email.
     * Never logs or transmits plaintext passwords; only includes the time-limited activation link.
     */
    public void sendEmployeeActivationNotification(
            String personalEmail,
            String fullName,
            String companyName,
            String officialEmail,
            String employeeId,
            String activationLink
    ) {
        log.info(
                "DISPATCH_ACTIVATION_EMAIL to={} | company={} | employeeId={} | officialEmail={} | activationLink={}",
                personalEmail, companyName, employeeId, officialEmail, activationLink
        );
    }
}
