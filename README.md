# 🎵 Telegram Music Bot 🤖

[![Java](https://img.shields.io/badge/Java-21-orange?style=flat&logo=openjdk)](https://www.java.com/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.1.4-brightgreen?style=flat&logo=springboot)](https://spring.io/projects/spring-boot)
[![Telegram API](https://img.shields.io/badge/Telegram%20Bot%20API-9.0.0-blue?style=flat&logo=telegram)](https://core.telegram.org/bots/api)

Telegram-бот для поиска и прослушивания музыки, написанный на Java с использованием Spring Boot и официальной библиотеки Telegram Bot API.

## ✨ Возможности

*   🔍 **Поиск музыки**: Поиск треков по названию и исполнителю.
*   🎧 **Прослушивание треков**: Воспроизведение найденных композиций прямо в Telegram.
*   📋 **История запросов**: Сохранение истории поиска пользователей.
*   ⚡ **Быстрая работа**: Оптимизированная работа благодаря Spring Boot и асинхронным запросам.

## 🛠 Технологии

*   **Java 21**
*   **Spring Boot 3.1.4** (Боты, Web)
*   **Telegram Bot API 9.0.0**
*   **Lombok** - для уменьшения boilerplate кода
*   **Maven** - для сборки проекта и управления зависимостями

## 🚀 Быстрый старт

### Предварительные требования

1.  **Java 21+**: Убедитесь, что у вас установлена JDK версии 21 или выше.
2.  **Maven 3.6+**: Необходим для сборки проекта.
3.  **Telegram Bot Token**: Получите токен для своего бота у [@BotFather](https://t.me/BotFather).

### Установка и запуск

1.  **Клонируйте репозиторий**:
    ```bash
    git clone https://github.com/DKAVrZoV65F/spring-telegram-music-bot.git
    cd spring-telegram-music-bot
    ```

2.  **Настройте конфигурацию**:
    *   Создайте файл `src/main/resources/application.yml`.
    *   Добавьте в него свой Telegram токен и имя бота (замените `YOUR_BOT_TOKEN` и `YOUR_BOT_USERNAME` на реальные значения):
    ```yaml
    bot:
      token: YOUR_BOT_TOKEN
      name: YOUR_BOT_USERNAME
    ```

3.  **Соберите и запустите проект**:
    ```bash
    # Сборка проекта (с запуском тестов)
    mvn clean install

    # Или сборка без тестов
    mvn clean install -DskipTests

    # Запуск приложения
    mvn spring-boot:run
    ```

    *   **Или** запустите напрямую через IDE, откройте класс `MusicBotApplication` и запустите метод `main`.

4.  **Найдите своего бота в Telegram** и начните с ним общение командой `/start`.

## 📋 Использование

После запуска просто найдите своего бота в Telegram и отправьте ему команду:

*   `/start` или `/help` - показать приветственное сообщение и список доступных команд.
*   Бот отправит вам результаты, из которых вы сможете выбрать трек для прослушивания.

---

## 📄 Лицензия

Этот проект создан в учебных целях.
