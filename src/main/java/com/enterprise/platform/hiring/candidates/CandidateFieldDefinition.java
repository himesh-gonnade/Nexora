package com.enterprise.platform.hiring.candidates;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.user.User;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "candidate_field_definitions")
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class CandidateFieldDefinition extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "field_name", nullable = false, length = 120)
    private String fieldName;

    @Column(name = "display_label", nullable = false, length = 160)
    private String displayLabel;

    @Builder.Default
    @Column(name = "field_type", nullable = false, length = 40)
    private String fieldType = "TEXT";

    @Builder.Default
    @Column(name = "required", nullable = false)
    private boolean required = false;

    @Column(name = "default_value", columnDefinition = "TEXT")
    private String defaultValue;

    @Column(name = "options_json", columnDefinition = "TEXT")
    private String optionsJson;

    @Builder.Default
    @Column(name = "visible", nullable = false)
    private boolean visible = true;

    @Builder.Default
    @Column(name = "display_order", nullable = false)
    private int displayOrder = 0;

    @Builder.Default
    @Column(name = "deleted", nullable = false)
    private boolean deleted = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
