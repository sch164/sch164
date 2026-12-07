"""
Главный файл сервера.
Запускает веб-сервер на Flask, который обрабатывает запросы.
"""

from flask import Flask, jsonify, request, render_template, send_from_directory
from flask_cors import CORS
import json
import math
import os
import uuid
from datetime import datetime
from werkzeug.utils import secure_filename
from PIL import Image

# Импорт нейросети
from neural_verifier import NeuralVerifier
from training_data import training_events, training_labels

# Импорт спам-фильтра
from spam_filter import spam_filter


# ================================================================
# ПУТИ И НАСТРОЙКИ
# ================================================================

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_FILE = os.path.join(BASE_DIR, 'data', 'events.json')
FRONTEND_DIR = os.path.join(BASE_DIR, 'frontend')

# Папка для загрузки фотографий
UPLOAD_DIR = os.path.join(BASE_DIR, 'uploads')
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Настройки загрузки
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 МБ

# Пароль модератора
MODERATOR_PASSWORD = "school164"


# ================================================================
# СОЗДАНИЕ ПРИЛОЖЕНИЯ
# ================================================================

app = Flask(
    __name__,
    template_folder=os.path.join(FRONTEND_DIR, 'templates'),
    static_folder=os.path.join(FRONTEND_DIR, 'static')
)
CORS(app)

# ============================================================
# ОТКЛЮЧАЕМ КЭШИРОВАНИЕ (для разработки)
# ============================================================
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 0
app.config['TEMPLATES_AUTO_RELOAD'] = True

@app.after_request
def add_no_cache_headers(response):
    """Запрещает браузеру кэшировать ответы"""
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    response.headers['Pragma'] = 'no-cache'
    response.headers['Expires'] = '0'
    return response
app.config['UPLOAD_FOLDER'] = UPLOAD_DIR
app.config['MAX_CONTENT_LENGTH'] = MAX_FILE_SIZE


# ================================================================
# ИНИЦИАЛИЗАЦИЯ НЕЙРОСЕТИ
# ================================================================

print("=" * 50)
print("🧠 Инициализация нейросети-верификатора...")
verifier = NeuralVerifier()

if not verifier.is_trained:
    print("📚 Обучение нейросети при первом запуске...")
    verifier.train(training_events, training_labels)
else:
    print("✅ Нейросеть готова к работе!")
print("=" * 50)


# ================================================================
# ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
# ================================================================

def load_events():
    """Загружает события из файла JSON"""
    if not os.path.exists(DATA_FILE):
        return []
    with open(DATA_FILE, 'r', encoding='utf-8') as f:
        return json.load(f)


def save_events(events):
    """Сохраняет события в файл JSON"""
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(events, f, ensure_ascii=False, indent=2)


def allowed_file(filename):
    """Проверяет, разрешён ли формат файла"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def save_uploaded_photo(file):
    """
    Сохраняет загруженное фото и возвращает его имя.
    Автоматически сжимает большие изображения.
    """
    if not file or not file.filename:
        return None

    if not allowed_file(file.filename):
        return None

    # Генерируем уникальное имя
    ext = file.filename.rsplit('.', 1)[1].lower()
    unique_name = f"{uuid.uuid4().hex}.{ext}"
    filepath = os.path.join(UPLOAD_DIR, unique_name)

    # Сохраняем
    file.save(filepath)

    # Проверяем размер
    if os.path.getsize(filepath) > MAX_FILE_SIZE:
        os.remove(filepath)
        return None

    # Сжимаем большие изображения
    try:
        img = Image.open(filepath)
        if img.width > 1200 or img.height > 1200:
            img.thumbnail((1200, 1200), Image.LANCZOS)
            img.save(filepath, optimize=True, quality=85)
    except Exception as e:
        print(f"Ошибка обработки изображения: {e}")

    return unique_name


def calculate_distance(lat1, lon1, lat2, lon2):
    """
    Вычисляет расстояние между двумя точками на карте.
    Возвращает расстояние в километрах.
    """
    R = 6371  # Радиус Земли в километрах

    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)
    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)

    a = (math.sin(delta_lat / 2) ** 2 +
         math.cos(lat1_rad) * math.cos(lat2_rad) *
         math.sin(delta_lon / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    return R * c


# ================================================================
# ОСНОВНЫЕ МАРШРУТЫ
# ================================================================

@app.route('/uploads/<filename>')
def uploaded_file(filename):
    """Отдаёт загруженное фото"""
    return send_from_directory(UPLOAD_DIR, filename)


@app.route('/')
def index():
    """Главная страница - отдаёт HTML файл"""
    return render_template('index.html')


@app.route('/api/events/nearby', methods=['GET'])
def get_nearby_events():
    """
    API: возвращает события рядом с пользователем.
    Параметры: lat (широта), lng (долгота), radius (радиус в км)
    """
    try:
        user_lat = float(request.args.get('lat'))
        user_lng = float(request.args.get('lng'))
        radius_km = float(request.args.get('radius', 1.0))
    except (TypeError, ValueError):
        return jsonify({'error': 'Неверные координаты'}), 400

    events = load_events()
    nearby = []

    for event in events:
        # Показываем только одобренные события обычным пользователям
        if event.get('status', 'approved') != 'approved':
            continue

        distance = calculate_distance(
            user_lat, user_lng,
            event['latitude'], event['longitude']
        )

        if distance <= radius_km:
            event_copy = event.copy()
            event_copy['distance'] = round(distance, 3)
            nearby.append(event_copy)

    nearby.sort(key=lambda x: x['distance'])

    return jsonify({
        'count': len(nearby),
        'events': nearby,
        'user_location': {'lat': user_lat, 'lng': user_lng}
    })


@app.route('/api/events', methods=['POST'])
def add_event():
    """
    API: добавляет новое событие.
    Проверяет: спам-фильтр + нейросеть.
    Автоматически определяет категорию.
    Фото добавляет только модератор.
    """
    data = request.json

    # ========== 1. ПРОВЕРКА НА СПАМ ==========
    # ========== 1. ОПРЕДЕЛЯЕМ РОЛЬ ==========
    user_ip = request.remote_addr
    moderator_password = data.get('moderator_password', '')
    is_moderator = (moderator_password == MODERATOR_PASSWORD)

    # Спам-фильтр применяется ТОЛЬКО к гостям
    if not is_moderator:
        allowed, message = spam_filter.check_rate_limit(user_ip)
        if not allowed:
            return jsonify({'error': message}), 429

    title = data.get('title', '').strip()
    description = data.get('description', '').strip()

    if not title or not description:
        return jsonify({'error': 'Заполните название и описание'}), 400

    allowed, message = spam_filter.check_content(title, description)
    if not allowed:
        return jsonify({'error': message}), 400

    # ========== 2. ПРОВЕРКА КООРДИНАТ ==========
    try:
        latitude = float(data['latitude'])
        longitude = float(data['longitude'])
    except (KeyError, TypeError, ValueError):
        return jsonify({'error': 'Неверные координаты'}), 400

    if not (51 <= latitude <= 57 and 23 <= longitude <= 33):
        return jsonify({
            'error': 'Координаты должны быть в пределах Беларуси'
        }), 400

    # ========== 3. ФОТО ==========
    # Обычные пользователи НЕ могут добавлять фото.
    # Фото добавляются ТОЛЬКО через панель модератора.
    photos = []

    # ========== 4. ВЕРИФИКАЦИЯ НЕЙРОСЕТЬЮ ==========
    events = load_events()

    event_for_check = {
        'title': title,
        'description': description,
        'source': data.get('source', 'user_story'),
        'confirmations': 0,
        'photos': photos,
        'date': data.get('date', '')
    }

    verification = verifier.verify_event(event_for_check)

    # ========== 5. ОПРЕДЕЛЯЕМ СТАТУС ==========
    probability = verification['probability']

    if probability >= 0.75:
        status = 'approved'
    else:
        status = 'pending'

    # ========== 6. СОЗДАЁМ СОБЫТИЕ ==========
    new_event = {
        'id': max([e['id'] for e in events], default=0) + 1,
        'title': title,
        'description': description,
        'latitude': latitude,
        'longitude': longitude,
        'date': data.get('date', ''),
        'source': data.get('source', 'user_story'),
        'author_id': data.get('author_id', 'anonymous'),
        'category': verification['category'],
        'trust_score': round(verification['probability'] * 100, 1),
        'confirmations': 0,
        'photos': photos,
        'created_at': datetime.now().isoformat(),
        'status': status
    }

    events.append(new_event)
    save_events(events)

    # Регистрируем в спам-фильтре ТОЛЬКО гостей
    if not is_moderator:
        spam_filter.register_event(user_ip)

    # ========== 7. СООБЩЕНИЕ ПОЛЬЗОВАТЕЛЮ ==========
    if status == 'approved':
        message = '✅ Спасибо! Ваше событие опубликовано.'
    else:
        message = '⏳ Событие отправлено на модерацию. Оно появится после проверки.'

    return jsonify({
        'success': True,
        'event': new_event,
        'verification': verification,
        'message': message
    })


@app.route('/api/events/<int:event_id>/confirm', methods=['POST'])
def confirm_event(event_id):
    """API: подтверждает событие (увеличивает счётчик)"""
    events = load_events()

    for event in events:
        if event['id'] == event_id:
            event['confirmations'] = event.get('confirmations', 0) + 1

            verification = verifier.verify_event(event)
            event['category'] = verification['category']
            event['trust_score'] = round(verification['probability'] * 100, 1)

            save_events(events)

            return jsonify({
                'success': True,
                'event': event,
                'verification': verification
            })

    return jsonify({'error': 'Событие не найдено'}), 404


@app.route('/api/stats', methods=['GET'])
def get_stats():
    """API: возвращает статистику по событиям (только одобренные)"""
    events = load_events()

    approved = [e for e in events if e.get('status', 'approved') == 'approved']

    stats = {
        'total': len(approved),
        'confirmed': sum(1 for e in approved if e.get('category') == 'confirmed'),
        'probable': sum(1 for e in approved if e.get('category') == 'probable'),
        'unconfirmed': sum(1 for e in approved if e.get('category') == 'unconfirmed'),
    }

    return jsonify(stats)


# ================================================================
# API ДЛЯ МОДЕРАЦИИ
# ================================================================

@app.route('/moderator')
def moderator_page():
    """Страница модератора"""
    return render_template('moderator.html')


@app.route('/api/moderator/login', methods=['POST'])
def moderator_login():
    """Проверка пароля модератора"""
    data = request.json
    password = data.get('password', '')

    if password == MODERATOR_PASSWORD:
        return jsonify({'success': True, 'message': 'Добро пожаловать!'})
    else:
        return jsonify({'success': False, 'error': 'Неверный пароль'}), 401


@app.route('/api/moderator/events', methods=['GET'])
def get_all_events_for_moderator():
    """
    API: возвращает ВСЕ события (включая pending и rejected).
    Требует проверки пароля через query-параметр.
    """
    password = request.args.get('password', '')

    if password != MODERATOR_PASSWORD:
        return jsonify({'error': 'Доступ запрещён'}), 403

    events = load_events()

    priority = {'pending': 0, 'approved': 1, 'rejected': 2}
    events.sort(key=lambda x: (
        priority.get(x.get('status', 'approved'), 1),
        x.get('created_at', '')
    ), reverse=False)

    stats = {
        'total': len(events),
        'pending': sum(1 for e in events if e.get('status') == 'pending'),
        'approved': sum(1 for e in events if e.get('status', 'approved') == 'approved'),
        'rejected': sum(1 for e in events if e.get('status') == 'rejected'),
    }

    return jsonify({
        'events': events,
        'stats': stats
    })


@app.route('/api/moderator/events/<int:event_id>/approve', methods=['POST'])
def approve_event(event_id):
    """Одобрить событие"""
    data = request.json
    password = data.get('password', '')

    if password != MODERATOR_PASSWORD:
        return jsonify({'error': 'Доступ запрещён'}), 403

    events = load_events()

    for event in events:
        if event['id'] == event_id:
            event['status'] = 'approved'
            event['moderated_at'] = datetime.now().isoformat()
            save_events(events)
            return jsonify({'success': True, 'event': event})

    return jsonify({'error': 'Событие не найдено'}), 404


@app.route('/api/moderator/events/<int:event_id>/reject', methods=['POST'])
def reject_event(event_id):
    """Отклонить событие"""
    data = request.json
    password = data.get('password', '')
    reason = data.get('reason', '')

    if password != MODERATOR_PASSWORD:
        return jsonify({'error': 'Доступ запрещён'}), 403

    events = load_events()

    for event in events:
        if event['id'] == event_id:
            event['status'] = 'rejected'
            event['reject_reason'] = reason
            event['moderated_at'] = datetime.now().isoformat()
            save_events(events)
            return jsonify({'success': True, 'event': event})

    return jsonify({'error': 'Событие не найдено'}), 404


@app.route('/api/moderator/events/<int:event_id>', methods=['DELETE'])
def delete_event_by_moderator(event_id):
    """Удалить событие полностью"""
    data = request.json
    password = data.get('password', '')

    if password != MODERATOR_PASSWORD:
        return jsonify({'error': 'Доступ запрещён'}), 403

    events = load_events()
    initial_count = len(events)
    events = [e for e in events if e['id'] != event_id]

    if len(events) == initial_count:
        return jsonify({'error': 'Событие не найдено'}), 404

    save_events(events)
    return jsonify({'success': True})


# ================================================================
# API ДЛЯ ЗАГРУЗКИ ФОТО (только модератор)
# ================================================================

@app.route('/api/moderator/upload-photo', methods=['POST'])
def moderator_upload_photo():
    """
    Загружает фото. Доступно ТОЛЬКО модератору.
    """
    password_value = request.form.get('password', '')

    if password_value != MODERATOR_PASSWORD:
        return jsonify({'error': 'Доступ запрещён'}), 403

    if 'photo' not in request.files:
        return jsonify({'error': 'Файл не найден'}), 400

    file = request.files['photo']

    if file.filename == '':
        return jsonify({'error': 'Файл не выбран'}), 400

    if not allowed_file(file.filename):
        return jsonify({
            'error': 'Недопустимый формат. Разрешены: JPG, PNG, GIF, WEBP'
        }), 400

    filename = save_uploaded_photo(file)

    if not filename:
        return jsonify({'error': 'Ошибка сохранения файла'}), 500

    return jsonify({
        'success': True,
        'filename': filename,
        'url': f'/uploads/{filename}'
    })


@app.route('/api/moderator/events/<int:event_id>/photos', methods=['PUT'])
def update_event_photos(event_id):
    """
    Обновляет список фото у события. Доступно ТОЛЬКО модератору.
    """
    data = request.json
    password_value = data.get('password', '')

    if password_value != MODERATOR_PASSWORD:
        return jsonify({'error': 'Доступ запрещён'}), 403

    photos = data.get('photos', [])

    if not isinstance(photos, list):
        return jsonify({'error': 'Photos должны быть списком'}), 400

    if len(photos) > 5:
        return jsonify({'error': 'Максимум 5 фото'}), 400

    events = load_events()

    for event in events:
        if event['id'] == event_id:
            event['photos'] = photos
            event['updated_at'] = datetime.now().isoformat()
            save_events(events)
            return jsonify({
                'success': True,
                'event': event
            })

    return jsonify({'error': 'Событие не найдено'}), 404



# ================================================================
# API ДЛЯ ПРОВЕРКИ ПАРОЛЯ МОДЕРАТОРА
# ================================================================

@app.route('/api/check-moderator', methods=['POST'])
def check_moderator():
    """
    Проверяет пароль модератора.
    Используется в форме добавления события.
    """
    data = request.json
    password_value = data.get('password', '')

    if password_value == MODERATOR_PASSWORD:
        return jsonify({'success': True, 'message': 'Пароль верный'})
    else:
        return jsonify({'success': False, 'error': 'Неверный пароль'}), 401

    # ================================================================
    # ЗАПУСК
    # ================================================================
if __name__ == '__main__':
    print("=" * 50)
    print("🎖️  Хроники Победы - сервер запущен")
    print("=" * 50)
    print(f"📁 Данные: {DATA_FILE}")
    print(f"📷 Фото: {UPLOAD_DIR}")
    print(f"🌐 Откройте в браузере: http://localhost:5000")
    print(f"🛡️ Панель модератора: http://localhost:5000/moderator")
    print("=" * 50)

    app.run(host='0.0.0.0', port=5000, debug=True)