package com.enterprise.platform.hiring;

import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.dto.HiringDtos.CandidateNotificationResponse;
import com.enterprise.platform.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class CandidateNotificationService {

    private static final ZoneId DEFAULT_ZONE = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("hh:mm a", Locale.ENGLISH);

    private final CandidateNotificationRepository notificationRepository;

    @Transactional
    public void notifyInterviewScheduled(Interview interview) {
        createAndDispatch(
                interview,
                "INTERVIEW_SCHEDULED",
                "Interview Scheduled: " + interview.getTitle(),
                buildScheduleMessage("scheduled", interview, null),
                interview.getId() + ":SCHEDULED:" + interview.getScheduledAt().toEpochMilli()
        );
    }

    @Transactional
    public void notifyInterviewRescheduled(Interview interview) {
        createAndDispatch(
                interview,
                "INTERVIEW_RESCHEDULED",
                "Interview Rescheduled: " + interview.getTitle(),
                buildScheduleMessage("rescheduled", interview, null),
                interview.getId() + ":RESCHEDULED:" + interview.getScheduledAt().toEpochMilli()
        );
    }

    @Transactional
    public void notifyInterviewCancelled(Interview interview, String reason) {
        createAndDispatch(
                interview,
                "INTERVIEW_CANCELLED",
                "Interview Cancelled: " + interview.getTitle(),
                buildScheduleMessage("cancelled", interview, reason),
                interview.getId() + ":CANCELLED:" + interview.getScheduledAt().toEpochMilli()
        );
    }

    @Transactional
    public void notifyOfferIssued(OfferLetter offer, boolean isReplacement) {
        String dedupKey = "OFFER:" + offer.getId() + ":V"
                + (offer.getVersionNumber() != null ? offer.getVersionNumber() : 1)
                + ":" + offer.getSentAt().toEpochMilli();
        if (notificationRepository.existsByDedupKey(dedupKey)) {
            return;
        }
        JobApplication app = offer.getApplication();
        String companyName = offer.getCompany().getName();
        String jobTitle = app.getJob().getTitle();
        String type = isReplacement ? "OFFER_REPLACED" : "OFFER_ISSUED";
        String title = isReplacement
                ? "Updated Offer Letter Available: " + offer.getPositionTitle()
                : "Offer Letter Received: " + offer.getPositionTitle();
        String message = isReplacement
                ? String.format(
                        "%s has issued an updated offer letter (v%d) for %s (%s). Please log in to your Nexora Candidate Portal to view, download, and respond.",
                        companyName,
                        offer.getVersionNumber() != null ? offer.getVersionNumber() : 1,
                        offer.getPositionTitle(),
                        jobTitle
                )
                : String.format(
                        "Congratulations! %s has sent you an offer letter for %s (%s). Please log in to your Nexora Candidate Portal to view, download, and respond.",
                        companyName,
                        offer.getPositionTitle(),
                        jobTitle
                );

        CandidateNotification saved = notificationRepository.save(CandidateNotification.builder()
                .company(offer.getCompany())
                .candidate(app.getCandidate())
                .application(app)
                .notificationType(type)
                .title(title)
                .message(message)
                .jobTitle(jobTitle)
                .companyName(companyName)
                .contactInfo(offer.getIssuedBy() != null ? offer.getIssuedBy().getEmail() : null)
                .dedupKey(dedupKey)
                .read(false)
                .build());

        log.info(
                "DISPATCH_CANDIDATE_OFFER_EMAIL | brand=Nexora | to={} ({}) | type={} | offerId={} | company={} | position={} | offerType={} | version={} | portalUrl=/dashboard/candidate?tab=offers",
                saved.getCandidate().getEmail(),
                saved.getCandidate().getFullName(),
                type,
                offer.getId(),
                companyName,
                offer.getPositionTitle(),
                offer.getOfferType(),
                offer.getVersionNumber()
        );
    }

    private void createAndDispatch(
            Interview interview,
            String type,
            String title,
            String message,
            String dedupKey
    ) {
        if (notificationRepository.existsByDedupKey(dedupKey)) {
            return;
        }
        JobApplication app = interview.getApplication();
        String contactInfo = interview.getInterviewerEmail() != null && !interview.getInterviewerEmail().isBlank()
                ? interview.getInterviewerEmail()
                : (interview.getScheduledBy() != null ? interview.getScheduledBy().getEmail() : null);

        CandidateNotification saved = notificationRepository.save(CandidateNotification.builder()
                .company(interview.getCompany())
                .candidate(app.getCandidate())
                .interview(interview)
                .application(app)
                .notificationType(type)
                .title(title)
                .message(message)
                .jobTitle(app.getJob().getTitle())
                .companyName(interview.getCompany().getName())
                .scheduledAt(interview.getScheduledAt())
                .durationMinutes(interview.getDurationMinutes())
                .interviewMode(interview.getInterviewMode())
                .interviewType(interview.getInterviewType() != null ? interview.getInterviewType().name() : null)
                .meetingLink(interview.getMeetingLink())
                .location(interview.getLocation())
                .interviewerName(interview.getInterviewerName())
                .instructions(interview.getInstructions())
                .contactInfo(contactInfo)
                .dedupKey(dedupKey)
                .read(false)
                .build());

        dispatchBrandedEmail(saved);
    }

    private String buildScheduleMessage(String action, Interview interview, String cancelReason) {
        ZonedDateTime zdt = interview.getScheduledAt().atZone(DEFAULT_ZONE);
        String dateStr = DATE_FMT.format(zdt);
        String timeStr = TIME_FMT.format(zdt);
        String jobTitle = interview.getApplication().getJob().getTitle();
        String companyName = interview.getCompany().getName();
        String mode = interview.getInterviewMode() != null ? interview.getInterviewMode() : "ONLINE";

        if ("cancelled".equals(action)) {
            String base = String.format(
                    "Your %s interview for %s at %s originally scheduled on %s at %s has been cancelled.",
                    interview.getTitle(), jobTitle, companyName, dateStr, timeStr
            );
            if (cancelReason != null && !cancelReason.isBlank()) {
                base += " Reason: " + cancelReason.trim();
            }
            return base;
        }

        StringBuilder sb = new StringBuilder();
        sb.append(String.format(
                "Your %s interview for %s at %s has been %s for %s at %s (%d mins, %s).",
                interview.getTitle(), jobTitle, companyName, action, dateStr, timeStr,
                interview.getDurationMinutes() != null ? interview.getDurationMinutes() : 45,
                mode
        ));
        if ("ONLINE".equalsIgnoreCase(mode) && interview.getMeetingLink() != null && !interview.getMeetingLink().isBlank()) {
            sb.append(" Meeting Link: ").append(interview.getMeetingLink().trim());
        } else if (!"ONLINE".equalsIgnoreCase(mode) && interview.getLocation() != null && !interview.getLocation().isBlank()) {
            sb.append(" Location: ").append(interview.getLocation().trim());
        }
        return sb.toString();
    }

    private void dispatchBrandedEmail(CandidateNotification n) {
        String recipientEmail = n.getCandidate().getEmail();
        String recipientName = n.getCandidate().getFullName();
        String dateStr = n.getScheduledAt() != null ? DATE_FMT.format(n.getScheduledAt().atZone(DEFAULT_ZONE)) : "";
        String timeStr = n.getScheduledAt() != null ? TIME_FMT.format(n.getScheduledAt().atZone(DEFAULT_ZONE)) : "";

        // Nexora-branded structured email dispatch (logged cleanly when SMTP is not configured)
        log.info(
                "DISPATCH_CANDIDATE_INTERVIEW_EMAIL | brand=Nexora | to={} ({}) | type={} | subject={} | company={} | job={} | date={} | time={} | mode={} | link={} | location={} | interviewer={} | contact={}",
                recipientEmail,
                recipientName,
                n.getNotificationType(),
                n.getTitle(),
                n.getCompanyName(),
                n.getJobTitle(),
                dateStr,
                timeStr,
                n.getInterviewMode(),
                n.getMeetingLink(),
                n.getLocation(),
                n.getInterviewerName(),
                n.getContactInfo()
        );
    }

    @Transactional(readOnly = true)
    public List<CandidateNotificationResponse> listNotifications(UserPrincipal principal) {
        return notificationRepository.findAllByCandidateIdOrderByCreatedAtDesc(principal.getId()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(UserPrincipal principal) {
        return notificationRepository.countByCandidateIdAndReadFalse(principal.getId());
    }

    @Transactional
    public CandidateNotificationResponse markAsRead(UUID notificationId, UserPrincipal principal) {
        CandidateNotification n = notificationRepository.findByIdAndCandidateId(notificationId, principal.getId())
                .orElseThrow(() -> ApiException.notFound("Notification not found"));
        if (!n.isRead()) {
            n.setRead(true);
            n.setReadAt(Instant.now());
            n = notificationRepository.save(n);
        }
        return toResponse(n);
    }

    @Transactional
    public void markAllAsRead(UserPrincipal principal) {
        List<CandidateNotification> list = notificationRepository.findAllByCandidateIdOrderByCreatedAtDesc(principal.getId());
        Instant now = Instant.now();
        for (CandidateNotification n : list) {
            if (!n.isRead()) {
                n.setRead(true);
                n.setReadAt(now);
                notificationRepository.save(n);
            }
        }
    }

    private CandidateNotificationResponse toResponse(CandidateNotification n) {
        return CandidateNotificationResponse.builder()
                .id(n.getId())
                .companyId(n.getCompany().getId())
                .companyName(n.getCompanyName())
                .interviewId(n.getInterview() != null ? n.getInterview().getId() : null)
                .applicationId(n.getApplication() != null ? n.getApplication().getId() : null)
                .notificationType(n.getNotificationType())
                .title(n.getTitle())
                .message(n.getMessage())
                .jobTitle(n.getJobTitle())
                .scheduledAt(n.getScheduledAt())
                .durationMinutes(n.getDurationMinutes())
                .interviewMode(n.getInterviewMode())
                .interviewType(n.getInterviewType())
                .meetingLink(n.getMeetingLink())
                .location(n.getLocation())
                .interviewerName(n.getInterviewerName())
                .instructions(n.getInstructions())
                .contactInfo(n.getContactInfo())
                .read(n.isRead())
                .readAt(n.getReadAt())
                .createdAt(n.getCreatedAt())
                .build();
    }
}
