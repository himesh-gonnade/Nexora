package com.enterprise.platform.offboarding.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.offboarding.model.OffboardingEnums.ResignationStatus;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "offboarding_resignation_history")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OffboardingResignationHistory extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "resignation_request_id", nullable = false)
    private OffboardingResignationRequest resignationRequest;

    @Column(name = "action_type", nullable = false, length = 50)
    private String actionType;

    @Enumerated(EnumType.STRING)
    @Column(name = "previous_status", length = 40)
    private ResignationStatus previousStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "new_status", length = 40)
    private ResignationStatus newStatus;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_user_id")
    private User actorUser;

    @Column(name = "actor_name", length = 200)
    private String actorName;

    @Column(name = "actor_role", length = 80)
    private String actorRole;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;

    @Column(name = "attachment_filename", length = 255)
    private String attachmentFilename;

    @Column(name = "attachment_content_type", length = 150)
    private String attachmentContentType;

    @Column(name = "attachment_data")
    private byte[] attachmentData;
}
