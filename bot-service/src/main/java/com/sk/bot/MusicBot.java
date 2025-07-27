package com.sk.bot;

import com.sk.config.BotConfig;
import com.sk.model.AudioFile;
import com.sk.model.User;
import com.sk.service.AudioFileService;
import com.sk.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.telegram.telegrambots.longpolling.BotSession;
import org.telegram.telegrambots.longpolling.starter.AfterBotRegistration;
import org.telegram.telegrambots.longpolling.starter.SpringLongPollingBot;
import org.telegram.telegrambots.longpolling.util.LongPollingSingleThreadUpdateConsumer;
import org.telegram.telegrambots.meta.api.methods.send.SendMessage;
import org.telegram.telegrambots.meta.api.objects.Update;
import org.telegram.telegrambots.meta.api.objects.message.Message;
import org.telegram.telegrambots.meta.api.objects.replykeyboard.ReplyKeyboardMarkup;
import org.telegram.telegrambots.meta.api.objects.replykeyboard.buttons.KeyboardButton;
import org.telegram.telegrambots.meta.api.objects.replykeyboard.buttons.KeyboardRow;
import org.telegram.telegrambots.meta.api.objects.webapp.WebAppInfo;
import org.telegram.telegrambots.meta.exceptions.TelegramApiException;
import org.telegram.telegrambots.meta.generics.TelegramClient;

import java.io.File;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
@RequiredArgsConstructor
@Slf4j
public class MusicBot implements SpringLongPollingBot, LongPollingSingleThreadUpdateConsumer {

    private final BotConfig botConfig;
    private final TelegramClient telegramClient;
    private final UserService userService;
    private final AudioFileService audioFileService;
    private String url;

    // Состояния пользователя: UPLOAD_MODE, DELETE_MODE
    private final Map<Long, String> userStates = new ConcurrentHashMap<>();
    // Временное хранилище для списка файлов при удалении
    private final Map<Long, List<AudioFile>> userFilesCache = new ConcurrentHashMap<>();

    @Override
    public String getBotToken() {
        return botConfig.getToken();
    }

    @Override
    public void consume(Update update) {
        if (!update.hasMessage()) return;

        Message message = update.getMessage();
        long chatId = message.getChatId();
        Long userId = message.getFrom().getId();

        if (message.hasText()) {
            handleTextCommand(message.getText(), message.getFrom(), chatId);
        } else if (message.hasAudio()) {
            if ("UPLOAD_MODE".equals(userStates.get(userId))) {
                handleAudioUpload(message);
                userStates.remove(userId);
            } else {
                sendMessage(chatId, "⛔ Сначала используйте команду /upload");
            }
        }
    }

    private void getURL() {
        url = botConfig.getUrl();
    }


    private void handleTextCommand(String text, org.telegram.telegrambots.meta.api.objects.User from, long chatId) {
        userService.registerIfAbsent(from);
        Long userId = from.getId();

        switch (text) {
            case "/start" -> handleStartCommand(chatId, from);
            case "/help" -> sendHelpMessage(chatId);
            case "/upload" -> handleUploadCommand(chatId, userId);
            case "/list" -> handleListCommand(chatId, userId);
            case "/delete" -> handleDeleteCommand(chatId, userId);
            default -> {
                if ("DELETE_MODE".equals(userStates.get(userId))) {
                    handleDeleteFileSelection(chatId, userId, text);
                } else {
                    sendMessage(chatId, "🤖 Неизвестная команда. Используйте /help");
                }
            }
        }
    }

    private void handleStartCommand(long chatId, org.telegram.telegrambots.meta.api.objects.User from) {
        getURL();
        String webAppUrl = url + "?user_id=" + from.getId();

        KeyboardButton button = KeyboardButton.builder()
                .text("🎵 Открыть плеер")
                .webApp(new WebAppInfo(webAppUrl))
                .build();

        KeyboardRow row = new KeyboardRow();
        row.add(button);

        ReplyKeyboardMarkup keyboard = ReplyKeyboardMarkup.builder()
                .keyboard(List.of(row))
                .resizeKeyboard(true)
                .build();

        SendMessage msg = SendMessage.builder()
                .chatId(chatId)
                .text("👋 Привет! Это музыкальный бот.\n🎵 Нажми на кнопку ниже, чтобы открыть плеер.")
                .replyMarkup(keyboard)
                .build();

        try {
            telegramClient.execute(msg);
        } catch (TelegramApiException e) {
            log.error("Ошибка при отправке кнопки MiniApp:", e);
        }
    }

    private void sendHelpMessage(long chatId) {
        sendMessage(chatId, """
                📜 Доступные команды:
                /start — запуск бота
                /help — справка по командам
                /upload — загрузить аудиофайл
                /list — показать мои аудиофайлы
                /delete — удалить аудиофайл
                """);
    }

    private void handleUploadCommand(long chatId, Long userId) {
        userStates.put(userId, "UPLOAD_MODE");
        sendMessage(chatId, "📤 Отправьте аудиофайл для загрузки");
    }

    private void handleListCommand(long chatId, Long userId) {
        User user = userService.getByTelegramId(userId);
        if (user == null) {
            sendMessage(chatId, "❌ Пользователь не найден");
            return;
        }

        List<AudioFile> audioFiles = audioFileService.findByUser(user);
        if (audioFiles.isEmpty()) {
            sendMessage(chatId, "📭 У вас нет загруженных аудиофайлов");
            return;
        }

        StringBuilder sb = new StringBuilder("📋 Ваши аудиофайлы:\n");
        int counter = 1;
        for (AudioFile file : audioFiles) {
            sb.append(counter++)
                    .append(". ")
                    .append(file.getOriginalName())
                    .append(" (")
                    .append(formatFileSize(file.getSize()))
                    .append(")\n");
        }
        sendMessage(chatId, sb.toString());
    }

    private void handleDeleteCommand(long chatId, Long userId) {
        User user = userService.getByTelegramId(userId);
        if (user == null) {
            sendMessage(chatId, "❌ Пользователь не найден");
            return;
        }

        List<AudioFile> audioFiles = audioFileService.findByUser(user);
        if (audioFiles.isEmpty()) {
            sendMessage(chatId, "📭 Нет файлов для удаления");
            return;
        }

        userFilesCache.put(userId, audioFiles);
        userStates.put(userId, "DELETE_MODE");

        StringBuilder sb = new StringBuilder("🔢 Выберите номер файла для удаления:\n");
        int counter = 1;
        for (AudioFile file : audioFiles) {
            sb.append(counter++)
                    .append(". ")
                    .append(file.getOriginalName())
                    .append("\n");
        }
        sendMessage(chatId, sb.toString());
    }

    private void handleDeleteFileSelection(long chatId, Long userId, String input) {
        try {
            int fileNumber = Integer.parseInt(input.trim());
            List<AudioFile> audioFiles = userFilesCache.get(userId);

            if (fileNumber < 1 || fileNumber > audioFiles.size()) {
                sendMessage(chatId, "❌ Неверный номер файла");
                return;
            }

            AudioFile fileToDelete = audioFiles.get(fileNumber - 1);
            deleteAudioFile(fileToDelete);
            userFilesCache.remove(userId);
            userStates.remove(userId);

            sendMessage(chatId, "✅ Файл удален: " + fileToDelete.getOriginalName());
        } catch (NumberFormatException e) {
            sendMessage(chatId, "❌ Введите номер файла цифрами");
        }
    }

    private void deleteAudioFile(AudioFile audioFile) {
        File file = new File(audioFile.getPath());
        if (file.exists() && !file.delete()) {
            log.error("Ошибка удаления файла: {}", audioFile.getPath());
        }

        audioFileService.deleteAudioFile(audioFile);
    }

    private void handleAudioUpload(Message message) {
        org.telegram.telegrambots.meta.api.objects.User tgUser = message.getFrom();
        User user = userService.registerIfAbsent(tgUser);

        var audio = message.getAudio();
        String fileId = audio.getFileId();
        String fileName = audio.getFileUniqueId() + ".mp3";
        String originalName = audio.getFileName() != null ?
                audio.getFileName() : "Без названия_" + System.currentTimeMillis();
        long size = audio.getFileSize();

        String uploadDir = "/Users/kamchatka/Projects/Java/telegram-music-bot/webapp-service/public/uploads/";
        String path = uploadDir + fileName;
        boolean isPublic = false;

        try {
            java.io.File dir = new java.io.File(uploadDir);
            if (!dir.exists()) {
                boolean created = dir.mkdirs();
                log.info("Директория создана: {}", created);
            }

            java.io.File outputFile = new java.io.File(path);

            audioFileService.downloadAudioFile(fileId, outputFile);

            long actualSize = outputFile.length();
            if (actualSize != size) {
                log.warn("Размер файла не совпадает! Ожидалось: {}, получено: {}", size, actualSize);
            }

            audioFileService.saveAudio(fileName, originalName, path, size, isPublic, user);
            sendMessage(message.getChatId(), "✅ Аудио сохранено: " + originalName);
        } catch (TelegramApiException e) {
            log.error("Ошибка Telegram API при скачивании аудиофайла", e);
            sendMessage(message.getChatId(), "❌ Ошибка Telegram: " + e.getMessage());
        } catch (IOException e) {
            log.error("Ошибка ввода-вывода при сохранении аудио", e);
            sendMessage(message.getChatId(), "❌ Ошибка сохранения файла на сервере");
        } catch (Exception e) {
            log.error("Неизвестная ошибка при сохранении аудио", e);
            sendMessage(message.getChatId(), "❌ Неизвестная ошибка при сохранении аудио");
        }
    }

    private String formatFileSize(long size) {
        if (size < 1024) return size + " B";
        int exp = (int) (Math.log(size) / Math.log(1024));
        char unit = "KMGTPE".charAt(exp - 1);
        return String.format("%.1f %sB", size / Math.pow(1024, exp), unit);
    }


    private void sendMessage(long chatId, String text) {
        try {
            telegramClient.execute(SendMessage.builder()
                    .chatId(chatId)
                    .text(text)
                    .build());
        } catch (TelegramApiException e) {
            log.error("Ошибка при отправке сообщения:", e);
        }
    }

    @Override
    public LongPollingSingleThreadUpdateConsumer getUpdatesConsumer() {
        return this;
    }

    @AfterBotRegistration
    public void afterBotRegistration(BotSession session) {
        log.info("✅ Бот зарегистрирован. Сессия активна: {}", session.isRunning());
    }
}
