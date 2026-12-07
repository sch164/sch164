"""
Скрипт для обучения нейросети.
Запустите его один раз, чтобы обучить модель.
"""

from neural_verifier import NeuralVerifier
from training_data import training_events, training_labels


def main():
    print("🎖️ Хроники Победы — обучение нейросети")
    print()

    # Создаём нейросеть
    verifier = NeuralVerifier()

    # Обучаем
    accuracy = verifier.train(training_events, training_labels)

    print()
    print("=" * 50)
    print("🧪 ТЕСТИРОВАНИЕ НА ПРИМЕРАХ")
    print("=" * 50)

    # Тестируем на нескольких примерах
    test_events = [
        {
            "title": "Оборона Могилёва",
            "description": "Оборона Могилёва проходила с 3 по 26 июля 1941 года. Архивные документы подтверждают участие 172-й стрелковой дивизии.",
            "source": "archive",
            "confirmations": 15,
            "photos": ["1.jpg", "2.jpg"],
            "date": "1941-07-03"
        },
        {
            "title": "Слух о бункере",
            "description": "Говорят, где-то во дворе есть бункер.",
            "source": "user_story",
            "confirmations": 0,
            "photos": [],
            "date": ""
        },
        {
            "title": "Памятник воинам",
            "description": "Памятник установлен в 1965 году. Известны имена 30 героев.",
            "source": "official",
            "confirmations": 8,
            "photos": ["1.jpg"],
            "date": "1965-05-09"
        }
    ]

    for i, event in enumerate(test_events, 1):
        result = verifier.verify_event(event)
        print(f"\n📌 Тест {i}: {event['title']}")
        print(f"   Вероятность: {result['probability']:.2%}")
        print(f"   Категория: {result['label']}")
        print(f"   Метод: {result['method']}")


if __name__ == '__main__':
    main()