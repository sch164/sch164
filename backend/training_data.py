"""
Обучающие данные для нейросети.
Здесь собраны примеры событий и их категории.
1 = подтверждённое событие
0 = неподтверждённое событие
"""

# ✅ ПОДТВЕРЖДЁННЫЕ СОБЫТИЯ (примеры)
confirmed_events = [
    {
        "title": "Оборона Брестской крепости",
        "description": "Брестская крепость держала оборону с 22 июня по 23 июля 1941 года. Обороной руководили Пётр Гаврилов, Иван Зубачёв. Событие документально подтверждено архивами.",
        "source": "museum",
        "confirmations": 25,
        "photos": ["photo1.jpg", "photo2.jpg", "photo3.jpg"],
        "date": "1941-06-22"
    },
    {
        "title": "Освобождение Минска",
        "description": "3 июля 1944 года Минск был освобождён в ходе операции Багратион. Известны имена командиров: Рокоссовский, Черняховский.",
        "source": "official",
        "confirmations": 30,
        "photos": ["photo1.jpg", "photo2.jpg"],
        "date": "1944-07-03"
    },
    {
        "title": "Хатынь",
        "description": "22 марта 1943 года деревня Хатынь была уничтожена карателями. Все жители погибли. Мемориал открыт в 1969 году.",
        "source": "museum",
        "confirmations": 20,
        "photos": ["photo1.jpg", "photo2.jpg"],
        "date": "1943-03-22"
    },
    {
        "title": "Партизанское движение",
        "description": "С 1941 по 1944 год в Беларуси действовало более 1200 партизанских отрядов. Архивные документы подтверждают численность.",
        "source": "archive",
        "confirmations": 18,
        "photos": ["photo1.jpg"],
        "date": "1941-07-01"
    },
    {
        "title": "Операция Багратион",
        "description": "С 23 июня по 29 августа 1944 года прошла операция Багратион. Освобождена Беларусь. Документы Генерального штаба.",
        "source": "official",
        "confirmations": 22,
        "photos": ["photo1.jpg", "photo2.jpg"],
        "date": "1944-06-23"
    },
    {
        "title": "Минское гетто",
        "description": "С 1941 по 1943 год в Минске существовало гетто. Погибло более 100 000 человек. Событие подтверждено музеем Холокоста.",
        "source": "museum",
        "confirmations": 15,
        "photos": ["photo1.jpg"],
        "date": "1941-07-20"
    },
    {
        "title": "Памятник на площади Победы",
        "description": "Монумент установлен в 1954 году в честь погибших воинов. Вечный огонь зажжён в 1961 году.",
        "source": "official",
        "confirmations": 12,
        "photos": ["photo1.jpg", "photo2.jpg"],
        "date": "1954-07-03"
    },
    {
        "title": "Подвиг Александра Матросова",
        "description": "27 февраля 1943 года Матросов закрыл своим телом амбразуру. Посмертно присвоено звание Героя Советского Союза.",
        "source": "book",
        "confirmations": 20,
        "photos": ["photo1.jpg"],
        "date": "1943-02-27"
    },
    {
        "title": "Освобождение Бреста",
        "description": "28 июля 1944 года Брест был освобождён советскими войсками. Документы Центрального архива подтверждают.",
        "source": "archive",
        "confirmations": 14,
        "photos": ["photo1.jpg"],
        "date": "1944-07-28"
    },
    {
        "title": "Дом-музей I съезда РСДРП",
        "description": "В этом доме в 1898 году прошёл I съезд РСДРП. Дом является филиалом музея истории Минска.",
        "source": "museum",
        "confirmations": 10,
        "photos": ["photo1.jpg", "photo2.jpg"],
        "date": "1898-03-01"
    }
]

# ❓ НЕПОДТВЕРЖДЁННЫЕ СОБЫТИЯ (примеры)
unconfirmed_events = [
    {
        "title": "Партизанский лагерь в лесу",
        "description": "Говорят, где-то в этом лесу был партизанский лагерь.",
        "source": "user_story",
        "confirmations": 0,
        "photos": [],
        "date": ""
    },
    {
        "title": "Подземный ход",
        "description": "Местные жители рассказывают о подземном ходе возле школы.",
        "source": "user_story",
        "confirmations": 1,
        "photos": [],
        "date": ""
    },
    {
        "title": "Старый памятник",
        "description": "Кто-то видел старый памятник в лесу, но точного места никто не знает.",
        "source": "unknown",
        "confirmations": 0,
        "photos": [],
        "date": ""
    },
    {
        "title": "Захоронение солдат",
        "description": "Бабушка рассказывала, что здесь когда-то хоронили солдат.",
        "source": "family_memory",
        "confirmations": 2,
        "photos": [],
        "date": ""
    },
    {
        "title": "Самолёт упал",
        "description": "По легенде, здесь упал советский самолёт в годы войны.",
        "source": "user_story",
        "confirmations": 1,
        "photos": [],
        "date": "1941"
    },
    {
        "title": "Сгоревшая деревня",
        "description": "Говорят, на этом месте была деревня, сожжённая фашистами.",
        "source": "user_story",
        "confirmations": 0,
        "photos": [],
        "date": ""
    },
    {
        "title": "Штаб партизан",
        "description": "Возможно, в этом здании был штаб партизанского отряда.",
        "source": "family_memory",
        "confirmations": 3,
        "photos": [],
        "date": ""
    },
    {
        "title": "Орудие в земле",
        "description": "Местные мальчишки находили здесь старое орудие.",
        "source": "user_story",
        "confirmations": 1,
        "photos": [],
        "date": ""
    },
    {
        "title": "Загадочный холм",
        "description": "Говорят, под этим холмом есть бункер.",
        "source": "unknown",
        "confirmations": 0,
        "photos": [],
        "date": ""
    },
    {
        "title": "Тайный склад оружия",
        "description": "Кто-то рассказывал о тайном складе оружия в подвале.",
        "source": "user_story",
        "confirmations": 0,
        "photos": [],
        "date": ""
    }
]

# Объединяем данные
training_events = confirmed_events + unconfirmed_events

# Метки: первые 10 - подтверждённые (1), остальные 10 - нет (0)
training_labels = [1] * len(confirmed_events) + [0] * len(unconfirmed_events)