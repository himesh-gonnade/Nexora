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
}
