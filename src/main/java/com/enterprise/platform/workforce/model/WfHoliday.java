package com.enterprise.platform.workforce.model;

import com.enterprise.platform.common.BaseEntity;
import com.enterprise.platform.company.Company;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "wf_holidays",
       uniqueConstraints = @UniqueConstraint(name = "uk_wfh_company_date", columnNames = {"company_id", "holiday_date"}))
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class WfHoliday extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "holiday_date", nullable = false)
    private LocalDate holidayDate;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "optional", nullable = false)
    @Builder.Default
    private boolean optional = false;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "holiday_type", nullable = false, length = 40)
    @Builder.Default
    private String holidayType = "PUBLIC";

    @Column(name = "status", nullable = false, length = 30)
    @Builder.Default
    private String status = "ACTIVE";

    @Column(name = "applicable_department_ids", columnDefinition = "TEXT")
    private String applicableDepartmentIds;

    @Column(name = "recurrence_type", nullable = false, length = 20)
    @Builder.Default
    private String recurrenceType = "ONE_TIME";

    @Column(name = "parent_holiday_id")
    private java.util.UUID parentHolidayId;

    @Column(name = "is_override", nullable = false)
    @Builder.Default
    private boolean override = false;

    @Column(name = "recurrence_month")
    private Integer recurrenceMonth;

    @Column(name = "recurrence_day")
    private Integer recurrenceDay;
}
