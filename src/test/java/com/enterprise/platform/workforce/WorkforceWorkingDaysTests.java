package com.enterprise.platform.workforce;

import com.enterprise.platform.company.Company;
import com.enterprise.platform.workforce.dto.WorkforceDtos.WorkingDaysPreviewDto;
import com.enterprise.platform.workforce.model.WfAttendancePolicy;
import com.enterprise.platform.workforce.model.WfHoliday;
import com.enterprise.platform.workforce.repo.WfAttendancePolicyRepository;
import com.enterprise.platform.workforce.repo.WfHolidayRepository;
import com.enterprise.platform.workforce.service.WorkforcePayrollService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorkforceWorkingDaysTests {

    @Mock private WfAttendancePolicyRepository attendancePolicyRepository;
    @Mock private WfHolidayRepository holidayRepository;

    @InjectMocks
    private WorkforcePayrollService payrollService;

    @Test
    void calculatesDecember2026WithSaturdaySundayAndHolidays() {
        UUID companyId = UUID.randomUUID();
        Company company = new Company();
        company.setId(companyId);

        WfAttendancePolicy policy = WfAttendancePolicy.builder()
                .company(company)
                .weeklyOffDays("SATURDAY,SUNDAY")
                .build();

        LocalDate start = LocalDate.of(2026, 12, 1);
        LocalDate end = LocalDate.of(2026, 12, 31);

        // Dec 25 (Fri) = weekday holiday; Dec 26 (Sat) = falls on weekly off (must not double-subtract)
        List<WfHoliday> holidays = List.of(
                WfHoliday.builder().company(company).holidayDate(LocalDate.of(2026, 12, 25)).name("Christmas").build(),
                WfHoliday.builder().company(company).holidayDate(LocalDate.of(2026, 12, 26)).name("Boxing Day").build()
        );

        when(attendancePolicyRepository.findByCompanyId(companyId)).thenReturn(Optional.of(policy));
        when(holidayRepository.findAllByCompanyIdAndHolidayDateBetweenOrderByHolidayDateAsc(companyId, start, end))
                .thenReturn(holidays);

        WorkingDaysPreviewDto result = payrollService.calculateWorkingDays(companyId, start, end);

        assertThat(result.getTotalCalendarDays()).isEqualTo(31);
        assertThat(result.getWeeklyOffDays()).isEqualTo(8);
        assertThat(result.getCompanyHolidays()).isEqualTo(1);
        assertThat(result.getScheduledWorkingDays()).isEqualTo(22);
        assertThat(result.getWeeklyOffPolicy()).isEqualTo("SATURDAY,SUNDAY");
    }

    @Test
    void respectsCustomSingleWeeklyOffAndPartialMonth() {
        UUID companyId = UUID.randomUUID();
        Company company = new Company();
        company.setId(companyId);

        WfAttendancePolicy policy = WfAttendancePolicy.builder()
                .company(company)
                .weeklyOffDays("SUNDAY")
                .build();

        LocalDate start = LocalDate.of(2026, 12, 10);
        LocalDate end = LocalDate.of(2026, 12, 20); // 11 days inclusive: Dec 13 (Sun) and Dec 20 (Sun) = 2 Sundays

        when(attendancePolicyRepository.findByCompanyId(companyId)).thenReturn(Optional.of(policy));
        when(holidayRepository.findAllByCompanyIdAndHolidayDateBetweenOrderByHolidayDateAsc(companyId, start, end))
                .thenReturn(List.of());

        WorkingDaysPreviewDto result = payrollService.calculateWorkingDays(companyId, start, end);

        assertThat(result.getTotalCalendarDays()).isEqualTo(11);
        assertThat(result.getWeeklyOffDays()).isEqualTo(2);
        assertThat(result.getCompanyHolidays()).isEqualTo(0);
        assertThat(result.getScheduledWorkingDays()).isEqualTo(9);
    }
}
