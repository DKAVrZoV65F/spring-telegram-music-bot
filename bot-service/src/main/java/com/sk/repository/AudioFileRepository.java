package com.sk.repository;

import com.sk.model.AudioFile;
import com.sk.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface AudioFileRepository extends JpaRepository<AudioFile, Long> {
    List<AudioFile> findByOwner(User user);

    @Modifying
    @Query("DELETE FROM AudioFile a WHERE a.id = :id")
    void deleteById(Long id);
}