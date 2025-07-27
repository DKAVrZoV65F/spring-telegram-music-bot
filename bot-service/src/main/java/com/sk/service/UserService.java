package com.sk.service;

import com.sk.model.User;
import com.sk.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;

    public User registerIfAbsent(org.telegram.telegrambots.meta.api.objects.User telegramUser) {
        Long telegramId = telegramUser.getId();

        return userRepository.findById(telegramId)
                .orElseGet(() -> {
                    User user = User.builder()
                            .telegramId(telegramId)
                            .username(telegramUser.getUserName())
                            .registeredAt(LocalDateTime.now())
                            .build();
                    return userRepository.save(user);
                });
    }

    public User getByTelegramId(Long telegramId) {
        return userRepository.findById(telegramId).orElse(null);
    }
}