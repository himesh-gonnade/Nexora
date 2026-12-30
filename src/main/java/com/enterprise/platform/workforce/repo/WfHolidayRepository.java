package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfHoliday;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfHolidayRepository extends JpaRepository<WfHoliday, UUID> {
    List<WfHoliday> findAllByCompanyIdOrderByHolidayDateAsc(UUID companyId);
    List<WfHoliday> findAllByCompanyIdAndHolidayDateBetweenOrderByHolidayDateAsc(UUID companyId, LocalDate from, LocalDate to);
    Optional<WfHoliday> findByCompanyIdAndHolidayDate(UUID companyId, LocalDate date);
    Optional<WfHoliday> findByIdAndCompanyId(UUID id, UUID companyId);
    List<WfHoliday> findAllByCompanyIdAndRecurrenceTypeAndParentHolidayIdIsNull(UUID companyId, String recurrenceType);
    boolean existsByCompanyIdAndParentHolidayIdAndHolidayDateBetween(UUID companyId, UUID parentHolidayId, LocalDate from, LocalDate to);
}
