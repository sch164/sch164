"""
Фильтр для защиты от спама и нежелательного контента.
"""

import re
from datetime import datetime, timedelta


class SpamFilter:
    """Проверяет события на спам"""

    # Запрещённые слова (можно расширить)
    BAD_WORDS = ['спам', 'реклама', 'казино', 'кредит', 'заработок','дурак']

    # Максимальная длина
    MAX_TITLE_LENGTH = 100
    MAX_DESCRIPTION_LENGTH = 2000

    def __init__(self):
        # Словарь: IP → список времени добавления событий
        self.user_events = {}

    def check_rate_limit(self, user_ip):
        """
        Проверяет, не слишком ли часто пользователь добавляет события.
        Лимит: 5 событий в час.
        """
        now = datetime.now()
        hour_ago = now - timedelta(hours=1)

        if user_ip not in self.user_events:
            self.user_events[user_ip] = []

        # Убираем старые записи
        self.user_events[user_ip] = [
            t for t in self.user_events[user_ip] if t > hour_ago
        ]

        # Проверяем лимит
        if len(self.user_events[user_ip]) >= 5:
            return False, "Слишком много событий за час. Попробуйте позже."

        return True, "OK"

    def register_event(self, user_ip):
        """Регистрирует добавленное событие"""
        if user_ip not in self.user_events:
            self.user_events[user_ip] = []
        self.user_events[user_ip].append(datetime.now())

    def check_content(self, title, description):
        """
        Проверяет содержимое на спам и запрещённые слова.
        Возвращает (можно_ли_опубликовать, причина).
        """
        # Проверка длины
        if len(title) > self.MAX_TITLE_LENGTH:
            return False, f"Заголовок слишком длинный (макс. {self.MAX_TITLE_LENGTH} символов)"

        if len(description) > self.MAX_DESCRIPTION_LENGTH:
            return False, f"Описание слишком длинное (макс. {self.MAX_DESCRIPTION_LENGTH} символов)"

        # Проверка на запрещённые слова
        text_lower = (title + " " + description).lower()
        for word in self.BAD_WORDS:
            if word in text_lower:
                return False, "Содержимое содержит недопустимые слова"

        # Проверка на большое количество ссылок
        links = re.findall(r'https?://\S+', description)
        if len(links) > 2:
            return False, "Слишком много ссылок в описании"

        # Проверка на CAPS (КРИК)
        if len(title) > 10 and title.isupper():
            return False, "Заголовок написан заглавными буквами"

        # Проверка на минимальную длину
        if len(description) < 20:
            return False, "Описание слишком короткое (минимум 20 символов)"

        return True, "OK"

    def get_spam_score(self, title, description):
        """
        Оценивает вероятность спама (0 — норм, 1 — точно спам).
        Используется для дополнительной оценки.
        """
        score = 0.0

        text = (title + " " + description).lower()

        # Много восклицательных знаков
        if text.count('!') > 5:
            score += 0.2

        # Много заглавных букв
        uppercase_ratio = sum(1 for c in text if c.isupper()) / max(len(text), 1)
        if uppercase_ratio > 0.3:
            score += 0.3

        # Ссылки
        links = re.findall(r'https?://\S+', text)
        score += min(len(links) * 0.15, 0.4)

        # Запрещённые слова
        for word in self.BAD_WORDS:
            if word in text:
                score += 0.5

        return min(score, 1.0)


# Создаём глобальный объект
spam_filter = SpamFilter()