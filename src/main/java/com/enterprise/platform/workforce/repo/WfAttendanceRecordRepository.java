package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfAttendanceRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WfAttendanceRecordRepository extends JpaRepository<WfAttendanceRecord, UUID> {
    Optional<WfAttendanceRecord> findByCompanyIdAndMembershipIdAndAttendanceDate(UUID companyId, UUID membershipId, LocalDate date);
    Optional<WfAttendanceRecord> findByIdAndCompanyId(UUID id, UUID companyId);
    List<WfAttendanceRecord> findAllByCompanyIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(UUID companyId, LocalDate from, LocalDate to);
    List<WfAttendanceRecord> findAllByCompanyIdAndMembershipIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(UUID companyId, UUID membershipId, LocalDate from, LocalDate to);
    List<WfAttendanceRecord> findAllByCompanyIdAndAttendanceDateOrderByCreatedAtAsc(UUID companyId, LocalDate date);
}
