"""
Модуль верификации событий.
Определяет категорию события: подтверждённое, вероятное, неподтверждённое.
"""


class EventVerifier:
    """Класс для проверки достоверности событий"""

    def __init__(self):
        # Веса для разных источников информации
        self.source_weights = {
            'museum': 40,  # Музейные данные - самые надёжные
            'archive': 35,  # Архивные документы
            'official': 40,  # Официальные источники
            'book': 30,  # Книги
            'family_memory': 20,  # Семейная память
            'user_story': 10,  # Рассказ пользователя
            'unknown': 0  # Неизвестный источник
        }

    def calculate_score(self, event):
        """
        Вычисляет рейтинг доверия к событию.
        Возвращает число от 0 до 100.
        """
        score = 0

        # 1. Проверяем источник (максимум 40 баллов)
        source = event.get('source', 'unknown')
        score += self.source_weights.get(source, 0)

        # 2. Проверяем количество подтверждений (максимум 30 баллов)
        confirmations = event.get('confirmations', 0)
        score += min(confirmations * 3, 30)

        # 3. Проверяем наличие доказательств (максимум 15 баллов)
        photos = event.get('photos', [])
        if len(photos) > 0:
            score += min(len(photos) * 5, 15)

        # 4. Если указана точная дата - плюс 15 баллов
        if event.get('date', ''):
            score += 15

        return min(score, 100)

    def get_category(self, score):
        """
        Определяет категорию по рейтингу.
        - 70+ → confirmed (подтверждено)
        - 40-69 → probable (вероятно)
        - меньше 40 → unconfirmed (не подтверждено)
        """
        if score >= 70:
            return 'confirmed'
        elif score >= 40:
            return 'probable'
        else:
            return 'unconfirmed'

    def verify(self, event):
        """
        Главный метод - проверяет событие и возвращает результат.
        """
        score = self.calculate_score(event)
        category = self.get_category(score)

        # Читаемые названия категорий
        labels = {
            'confirmed': '✅ Подтверждено',
            'probable': '⚠️ Требует проверки',
            'unconfirmed': '❓ Не подтверждено'
        }

        return {
            'score': score,
            'category': category,
            'label': labels[category]
        }