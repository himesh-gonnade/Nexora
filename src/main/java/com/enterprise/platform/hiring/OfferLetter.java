package com.enterprise.platform.hiring;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "offer_letters")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OfferLetter extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false, unique = true)
    private JobApplication application;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "issued_by", nullable = false)
    private User issuedBy;

    @Column(name = "position_title", nullable = false, length = 200)
    private String positionTitle;

    @Column(name = "salary_offered", nullable = false, length = 100)
    private String salaryOffered;

    @Column(name = "salary_amount", precision = 14, scale = 2)
    private BigDecimal salaryAmount;

    @Column(name = "salary_currency", nullable = false, length = 10)
    @Builder.Default
    private String salaryCurrency = "INR";

    @Enumerated(EnumType.STRING)
    @Column(name = "salary_frequency", nullable = false, length = 20)
    @Builder.Default
    private SalaryFrequency salaryFrequency = SalaryFrequency.YEARLY;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "terms", columnDefinition = "TEXT")
    private String terms;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private OfferStatus status;

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt;

    @Column(name = "responded_at")
    private Instant respondedAt;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Builder.Default
    @Column(name = "offer_type", nullable = false, length = 20)
    private String offerType = "GENERATED";

    @Column(name = "file_data")
    private byte[] fileData;

    @Column(name = "file_name", length = 255)
    private String fileName;

    @Column(name = "file_content_type", length = 120)
    private String fileContentType;

    @Column(name = "file_size_bytes")
    private Long fileSizeBytes;

    @Column(name = "uploaded_at")
    private Instant uploadedAt;

    @Builder.Default
    @Column(name = "version_number", nullable = false)
    private Integer versionNumber = 1;

    @Column(name = "viewed_at")
    private Instant viewedAt;
}
