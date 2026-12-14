package com.enterprise.platform.workforce.repo;

import com.enterprise.platform.workforce.model.WfAttendanceCorrection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WfAttendanceCorrectionRepository extends JpaRepository<WfAttendanceCorrection, UUID> {
    List<WfAttendanceCorrection> findAllByAttendanceIdOrderByCorrectedAtDesc(UUID attendanceId);
}
