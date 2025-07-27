package com.sk.service;

import com.sk.model.AudioFile;
import com.sk.model.User;
import com.sk.repository.AudioFileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.telegram.telegrambots.meta.api.methods.GetFile;
import org.telegram.telegrambots.meta.exceptions.TelegramApiException;
import org.telegram.telegrambots.meta.generics.TelegramClient;

import java.io.*;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class AudioFileService {

    private final AudioFileRepository audioFileRepository;
    private final TelegramClient telegramClient;

    public void saveAudio(String filename, String originalName, String path, long size, boolean isPublic, User user) {
        AudioFile audio = AudioFile.builder()
                .filename(filename)
                .originalName(originalName)
                .path(path)
                .size(size)
                .isPublic(isPublic)
                .uploadedAt(LocalDateTime.now())
                .owner(user)
                .build();

        audioFileRepository.save(audio);
    }

    public List<AudioFile> findByUser(User user) {
        return audioFileRepository.findByOwner(user);
    }

    public void deleteAudioFile(AudioFile audioFile) {
        audioFileRepository.delete(audioFile);
    }

    public void downloadAudioFile(String fileId, java.io.File outputFile) throws TelegramApiException, IOException {
        org.telegram.telegrambots.meta.api.objects.File fileInfo = telegramClient.execute(
                GetFile.builder().fileId(fileId).build()
        );

        java.io.File downloadedFile = telegramClient.downloadFile(fileInfo);

        try (InputStream in = new FileInputStream(downloadedFile);
             OutputStream out = new FileOutputStream(outputFile)) {
            byte[] buffer = new byte[1024];
            int length;
            while ((length = in.read(buffer)) > 0) {
                out.write(buffer, 0, length);
            }
        }

        if (!downloadedFile.delete()) {
            log.warn("Не удалось удалить временный файл: {}", downloadedFile.getPath());
        }
    }
}