"""
Нейронная сеть для верификации исторических событий.
Обучается на примерах и предсказывает, насколько событие достоверно.
"""

import numpy as np
from sklearn.neural_network import MLPClassifier
import pickle
import os
import re


class NeuralVerifier:
    """Нейросеть для проверки достоверности исторических событий"""

    def __init__(self):
        """
        Создаём нейросеть с двумя скрытыми слоями.

        hidden_layer_sizes=(16, 8) означает:
        - 1-й скрытый слой: 16 нейронов
        - 2-й скрытый слой: 8 нейронов
        - Выходной слой: 1 нейрон (вероятность от 0 до 1)
        """
        self.model = MLPClassifier(
            hidden_layer_sizes=(16, 8),  # Два скрытых слоя
            activation='relu',  # Функция активации
            solver='adam',  # Алгоритм обучения
            max_iter=2000,  # Максимум итераций обучения
            random_state=42,  # Для воспроизводимости
            verbose=False  # Не выводить логи
        )

        self.is_trained = False

        # Пути для сохранения модели
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.model_path = os.path.join(base_dir, 'data', 'neural_model.pkl')

        # Пытаемся загрузить уже обученную модель
        self.load_model()

    # ============== ИЗВЛЕЧЕНИЕ ПРИЗНАКОВ ==============

    def extract_features(self, event):
        """
        Преобразует событие в набор чисел (признаков) для нейросети.
        Возвращает список из 7 чисел, каждое от 0 до 1.
        """
        features = [
            self._source_score(event.get('source', 'unknown')),
            self._confirmations_score(event.get('confirmations', 0)),
            self._photos_score(event.get('photos', [])),
            self._description_score(event.get('description', '')),
            self._date_score(event.get('date', '')),
            self._names_score(event.get('description', '')),
            self._years_score(event.get('description', '')),
        ]
        return features

    def _source_score(self, source):
        """Оценка источника информации (от 0 до 1)"""
        scores = {
            'museum': 1.0,  # Музей — самый надёжный
            'archive': 0.95,  # Архив
            'official': 1.0,  # Официальный источник
            'book': 0.7,  # Книга
            'family_memory': 0.5,  # Семейная память
            'user_story': 0.2,  # Рассказ пользователя
            'unknown': 0.0  # Неизвестно
        }
        return scores.get(source, 0.0)

    def _confirmations_score(self, confirmations):
        """Оценка количества подтверждений (0 = 0, 10+ = 1)"""
        return min(confirmations / 10.0, 1.0)

    def _photos_score(self, photos):
        """Оценка количества фотографий (0 = 0, 5+ = 1)"""
        if not photos:
            return 0.0
        return min(len(photos) / 5.0, 1.0)

    def _description_score(self, description):
        """Оценка длины описания (0 символов = 0, 500+ символов = 1)"""
        if not description:
            return 0.0
        return min(len(description) / 500.0, 1.0)

    def _date_score(self, date):
        """Есть ли точная дата? (да = 1, нет = 0)"""
        return 1.0 if date and len(str(date)) >= 4 else 0.0

    def _names_score(self, text):
        """
        Есть ли имена собственные в тексте?
        Ищем слова с заглавной буквы.
        """
        if not text:
            return 0.0
        words = text.split()
        # Считаем слова с большой буквы (кроме первого в предложении)
        names_count = sum(1 for w in words if len(w) > 2 and w[0].isupper())
        return min(names_count / 5.0, 1.0)

    def _years_score(self, text):
        """
        Указаны ли годы (1941-1945)?
        Ищем числа в диапазоне 1900-1950.
        """
        if not text:
            return 0.0
        years = re.findall(r'19\d{2}', text)
        return min(len(years) / 3.0, 1.0)

    # ============== ОБУЧЕНИЕ ==============

    def train(self, events, labels):
        """
        Обучает нейросеть на примерах.

        events — список событий (словарей)
        labels — список меток (1 = подтверждено, 0 = не подтверждено)
        """
        print("=" * 50)
        print("🧠 ОБУЧЕНИЕ НЕЙРОСЕТИ")
        print("=" * 50)
        print(f"📚 Примеров для обучения: {len(events)}")
        print(f"✅ Подтверждённых: {sum(labels)}")
        print(f"❓ Неподтверждённых: {len(labels) - sum(labels)}")

        # Преобразуем события в числа
        X = np.array([self.extract_features(e) for e in events])
        y = np.array(labels)

        # Обучаем нейросеть
        print("\n⏳ Обучение...")
        self.model.fit(X, y)
        self.is_trained = True

        # Проверяем точность
        accuracy = self.model.score(X, y)
        print(f"\n✅ Нейросеть обучена!")
        print(f"📊 Точность на обучающих данных: {accuracy * 100:.1f}%")

        # Сохраняем модель
        self.save_model()

        return accuracy

    # ============== ПРЕДСКАЗАНИЕ ==============

    def predict(self, event):
        """
        Предсказывает вероятность достоверности события.
        Возвращает число от 0 до 1.
        """
        if not self.is_trained:
            # Если модель не обучена — используем правило
            print("⚠️ Нейросеть не обучена! Используем правило.")
            return self._rule_based(event)

        features = np.array([self.extract_features(event)])
        probability = self.model.predict_proba(features)[0][1]
        return float(probability)

    def _rule_based(self, event):
        """Простое правило, если нейросеть не обучена"""
        score = 0
        if event.get('source') in ['museum', 'archive', 'official']:
            score += 0.5
        if event.get('confirmations', 0) > 5:
            score += 0.3
        if event.get('photos'):
            score += 0.2
        return min(score, 1.0)

    def verify_event(self, event):
        """
        Комплексная проверка события.
        Возвращает словарь с вероятностью и категорией.
        """
        probability = self.predict(event)

        # Определяем категорию по вероятности
        if probability >= 0.75:
            category = 'confirmed'
            label = '✅ Подтверждено'
        elif probability >= 0.45:
            category = 'probable'
            label = '⚠️ Требует проверки'
        else:
            category = 'unconfirmed'
            label = '❓ Не подтверждено'

        return {
            'probability': round(probability, 3),
            'category': category,
            'label': label,
            'features': self.extract_features(event),
            'method': 'neural_network' if self.is_trained else 'rule_based'
        }

    # ============== СОХРАНЕНИЕ И ЗАГРУЗКА ==============

    def save_model(self):
        """Сохраняет обученную модель в файл"""
        # Убеждаемся, что папка существует
        os.makedirs(os.path.dirname(self.model_path), exist_ok=True)

        with open(self.model_path, 'wb') as f:
            pickle.dump(self.model, f)
        print(f"💾 Модель сохранена: {self.model_path}")

    def load_model(self):
        """Загружает обученную модель из файла"""
        if os.path.exists(self.model_path):
            try:
                with open(self.model_path, 'rb') as f:
                    self.model = pickle.load(f)
                self.is_trained = True
                print(f"✅ Загружена обученная модель: {self.model_path}")
            except Exception as e:
                print(f"⚠️ Не удалось загрузить модель: {e}")
                self.is_trained = False