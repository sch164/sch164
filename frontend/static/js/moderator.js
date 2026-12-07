// ================================================================
// ПАНЕЛЬ МОДЕРАТОРА
// ================================================================

let password = '';
let allEvents = [];
let currentFilter = 'pending';
let currentRejectId = null;

// Переменные для работы с фото
let currentPhotoEventId = null;
let currentPhotoEvent = null;


// ================================================================
// ВХОД
// ================================================================

async function tryLogin() {
    const input = document.getElementById('password-input');
    const errorDiv = document.getElementById('login-error');
    const pwd = input.value;

    if (!pwd) {
        errorDiv.textContent = 'Введите пароль';
        return;
    }

    try {
        const response = await fetch('/api/moderator/login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({password: pwd})
        });

        const data = await response.json();

        if (data.success) {
            password = pwd;
                       localStorage.setItem('moderator_password', pwd);

            document.getElementById('login-screen').style.display = 'none';
            document.getElementById('panel-screen').style.display = 'block';

            loadEvents();
        } else {
            errorDiv.textContent = data.error || 'Неверный пароль';
            input.value = '';
        }
    } catch (error) {
        errorDiv.textContent = 'Ошибка соединения: ' + error.message;
    }
}


function logout() {
        localStorage.removeItem('moderator_password');
    password = '';
    document.getElementById('panel-screen').style.display = 'none';
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('password-input').value = '';
}


// ================================================================
// ЗАГРУЗКА СОБЫТИЙ
// ================================================================

async function loadEvents() {
    try {
        const response = await fetch(
            `/api/moderator/events?password=${encodeURIComponent(password)}`
        );

        if (response.status === 403) {
            logout();
            alert('Сессия истекла. Войдите снова.');
            return;
        }

        const data = await response.json();
        allEvents = data.events;

        document.getElementById('stat-pending').textContent = data.stats.pending;
        document.getElementById('stat-approved').textContent = data.stats.approved;
        document.getElementById('stat-rejected').textContent = data.stats.rejected;
        document.getElementById('stat-total').textContent = data.stats.total;

        renderEvents();

    } catch (error) {
        console.error('Ошибка загрузки:', error);
        alert('Не удалось загрузить события');
    }
}


// ================================================================
// ОТОБРАЖЕНИЕ СОБЫТИЙ
// ================================================================

function renderEvents() {
    const container = document.getElementById('events-list');
    const emptyMsg = document.getElementById('empty-message');

    let filtered = allEvents;
    if (currentFilter !== 'all') {
        filtered = allEvents.filter(e =>
            (e.status || 'approved') === currentFilter
        );
    }

    if (filtered.length === 0) {
        container.innerHTML = '';
        emptyMsg.style.display = 'block';
        return;
    }

    emptyMsg.style.display = 'none';

    container.innerHTML = filtered.map(event => {
        const status = event.status || 'approved';
        const statusLabels = {
            'pending': '⏳ На модерации',
            'approved': '✅ Одобрено',
            'rejected': '❌ Отклонено'
        };

        const categoryLabels = {
            'confirmed': '✅ Подтверждено',
            'probable': '⚠️ Требует проверки',
            'unconfirmed': '❓ Не подтверждено'
        };

        const sourceLabels = {
            'museum': '🏛️ Музей',
            'archive': '📜 Архив',
            'official': '🏛️ Официальный',
            'book': '📚 Книга',
            'family_memory': '👨‍👩‍👧 Семейная память',
            'user_story': '💬 Рассказ'
        };

        // Формируем кнопки в зависимости от статуса
        let actionButtons = '';

        if (status === 'pending') {
            actionButtons = `
                <button class="btn btn-add-photo" onclick="openPhotoModal(${event.id})">
                    📷 Фото
                </button>
                <button class="btn btn-approve" onclick="approveEvent(${event.id})">
                    ✅ Одобрить
                </button>
                <button class="btn btn-reject" onclick="showRejectModal(${event.id})">
                    ❌ Отклонить
                </button>
                <button class="btn btn-delete" onclick="deleteEvent(${event.id})">
                    🗑️ Удалить
                </button>
            `;
        } else if (status === 'approved') {
            actionButtons = `
                <button class="btn btn-add-photo" onclick="openPhotoModal(${event.id})">
                    📷 Фото
                </button>
                <button class="btn btn-reject" onclick="showRejectModal(${event.id})">
                    ❌ Отклонить
                </button>
                <button class="btn btn-delete" onclick="deleteEvent(${event.id})">
                    🗑️ Удалить
                </button>
            `;
        } else {
            actionButtons = `
                <button class="btn btn-approve" onclick="approveEvent(${event.id})">
                    ✅ Восстановить
                </button>
                <button class="btn btn-delete" onclick="deleteEvent(${event.id})">
                    🗑️ Удалить
                </button>
            `;
        }

        // Причина отклонения
        let rejectReason = '';
        if (status === 'rejected' && event.reject_reason) {
            rejectReason = `
                <div style="background: #FFEBEE; padding: 10px; border-radius: 6px;
                            margin-bottom: 10px; color: #B71C1C; font-size: 13px;">
                    <b>Причина отклонения:</b> ${event.reject_reason}
                </div>
            `;
        }

        return `
            <div class="event-card ${status}">
                <div class="event-header">
                    <div class="event-title">${escapeHtml(event.title)}</div>
                    <div class="event-badges">
                        <span class="badge status-${status}">${statusLabels[status]}</span>
                        <span class="badge category-${event.category}">
                            ${categoryLabels[event.category] || event.category}
                        </span>
                        <span class="badge trust-score">
                            ${event.trust_score}%
                        </span>
                    </div>
                </div>

                ${renderEventPhotos(event)}

                ${rejectReason}

                <div class="event-description">${escapeHtml(event.description)}</div>

                <div class="event-meta">
                    <span>📍 ${event.latitude.toFixed(4)}, ${event.longitude.toFixed(4)}</span>
                    <span>📅 ${event.date || 'дата не указана'}</span>
                    <span>🔎 ${sourceLabels[event.source] || event.source}</span>
                    <span>📅 Добавлено: ${formatDate(event.created_at)}</span>
                    <span>👤 ${event.author_id || 'аноним'}</span>
                </div>

                <div class="event-actions">
                    ${actionButtons}
                </div>
            </div>
        `;
    }).join('');
}


// ================================================================
// ОТОБРАЖЕНИЕ ФОТОГРАФИЙ В КАРТОЧКЕ
// ================================================================

function renderEventPhotos(event) {
    if (!event.photos || event.photos.length === 0) return '';

    return `
        <div class="event-photos">
            ${event.photos.map(photo =>
                `<img src="/uploads/${photo}"
                      alt="Фото"
                      onclick="window.open('/uploads/${photo}', '_blank')" />`
            ).join('')}
        </div>
    `;
}


// ================================================================
// ДЕЙСТВИЯ С СОБЫТИЯМИ
// ================================================================

async function approveEvent(eventId) {
    if (!confirm('Одобрить это событие? Оно станет видимым для всех пользователей.')) {
        return;
    }

    try {
        const response = await fetch(`/api/moderator/events/${eventId}/approve`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({password: password})
        });

        const data = await response.json();

        if (data.success) {
            loadEvents();
        } else {
            alert('Ошибка: ' + (data.error || 'не удалось'));
        }
    } catch (error) {
        alert('Ошибка соединения');
    }
}


async function deleteEvent(eventId) {
    if (!confirm('⚠️ УДАЛИТЬ событие НАВСЕГДА? Это действие нельзя отменить.')) {
        return;
    }

    try {
        const response = await fetch(`/api/moderator/events/${eventId}`, {
            method: 'DELETE',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({password: password})
        });

        const data = await response.json();

        if (data.success) {
            loadEvents();
        } else {
            alert('Ошибка: ' + (data.error || 'не удалось'));
        }
    } catch (error) {
        alert('Ошибка соединения');
    }
}


// ================================================================
// МОДАЛЬНОЕ ОКНО ОТКЛОНЕНИЯ
// ================================================================

function showRejectModal(eventId) {
    currentRejectId = eventId;
    document.getElementById('reject-reason').value = '';
    document.getElementById('reject-modal').classList.add('active');
}


function closeRejectModal() {
    currentRejectId = null;
    document.getElementById('reject-modal').classList.remove('active');
}


async function confirmReject() {
    if (!currentRejectId) return;

    const reason = document.getElementById('reject-reason').value.trim();

    if (!reason) {
        alert('Укажите причину отклонения');
        return;
    }

    try {
        const response = await fetch(
            `/api/moderator/events/${currentRejectId}/reject`,
            {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    password: password,
                    reason: reason
                })
            }
        );

        const data = await response.json();

        if (data.success) {
            closeRejectModal();
            loadEvents();
        } else {
            alert('Ошибка: ' + (data.error || 'не удалось'));
        }
    } catch (error) {
        alert('Ошибка соединения');
    }
}


// ================================================================
// МОДАЛЬНОЕ ОКНО ДЛЯ ФОТО
// ================================================================

function openPhotoModal(eventId) {
    const event = allEvents.find(e => e.id === eventId);
    if (!event) return;

    currentPhotoEventId = eventId;
    currentPhotoEvent = event;

    document.getElementById('photo-modal-event-title').textContent =
        `Событие: ${event.title}`;

    renderCurrentPhotos();
    document.getElementById('photo-modal').classList.add('active');
}


function closePhotoModal() {
    currentPhotoEventId = null;
    currentPhotoEvent = null;
    document.getElementById('photo-modal').classList.remove('active');
}


function renderCurrentPhotos() {
    const container = document.getElementById('current-photos');
    container.innerHTML = '';

    if (!currentPhotoEvent || !currentPhotoEvent.photos ||
        currentPhotoEvent.photos.length === 0) {
        container.innerHTML =
            '<p style="color: #999; text-align: center; padding: 20px; grid-column: 1/-1;">' +
            '📷 Пока нет фотографий</p>';
        return;
    }

    currentPhotoEvent.photos.forEach((photo, index) => {
        const thumb = document.createElement('div');
        thumb.className = 'photo-thumb';
        thumb.innerHTML = `
            <img src="/uploads/${photo}"
                 alt="Фото"
                 onclick="window.open('/uploads/${photo}', '_blank')" />
            <button class="remove-btn"
                    onclick="removePhoto(${index})"
                    title="Удалить фото">×</button>
        `;
        container.appendChild(thumb);
    });
}


async function removePhoto(photoIndex) {
    if (!confirm('Удалить эту фотографию?')) return;

    const newPhotos = [...currentPhotoEvent.photos];
    newPhotos.splice(photoIndex, 1);

    try {
        const response = await fetch(
            `/api/moderator/events/${currentPhotoEventId}/photos`,
            {
                method: 'PUT',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    password: password,
                    photos: newPhotos
                })
            }
        );

        const data = await response.json();

        if (data.success) {
            currentPhotoEvent.photos = newPhotos;
            renderCurrentPhotos();
            loadEvents();
        } else {
            alert('Ошибка: ' + (data.error || 'не удалось'));
        }
    } catch (error) {
        alert('Ошибка соединения');
    }
}


async function uploadModeratorPhoto(file) {
    const formData = new FormData();
    formData.append('photo', file);
    formData.append('password', password);

    const tempId = 'upload_' + Date.now() + Math.random().toString(36).substr(2, 5);
    const container = document.getElementById('current-photos');
    const tempThumb = document.createElement('div');
    tempThumb.className = 'photo-thumb';
    tempThumb.id = tempId;
    tempThumb.innerHTML = `
        <img src="${URL.createObjectURL(file)}" />
        <div style="position: absolute; top: 50%; left: 50%;
                    transform: translate(-50%, -50%);
                    background: rgba(0,0,0,0.6); color: white;
                    padding: 4px 8px; border-radius: 4px;
                    font-size: 11px;">⏳</div>
    `;
    container.appendChild(tempThumb);

    try {
        const response = await fetch('/api/moderator/upload-photo', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (data.success) {
            const newPhotos = [...(currentPhotoEvent.photos || []), data.filename];

            const updateResp = await fetch(
                `/api/moderator/events/${currentPhotoEventId}/photos`,
                {
                    method: 'PUT',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({
                        password: password,
                        photos: newPhotos
                    })
                }
            );

            const updateData = await updateResp.json();

            if (updateData.success) {
                currentPhotoEvent.photos = newPhotos;
                renderCurrentPhotos();
                loadEvents();
            } else {
                document.getElementById(tempId)?.remove();
                alert('Ошибка прикрепления');
            }
        } else {
            document.getElementById(tempId)?.remove();
            alert('Ошибка: ' + (data.error || 'неизвестная'));
        }
    } catch (error) {
        document.getElementById(tempId)?.remove();
        alert('Ошибка соединения');
        console.error(error);
    }
}


// ================================================================
// ФИЛЬТРЫ И ИНИЦИАЛИЗАЦИЯ
// ================================================================

document.addEventListener('DOMContentLoaded', () => {
    // Кнопки фильтров
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-btn').forEach(b =>
                b.classList.remove('active')
            );
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderEvents();
        });
    });

    // Обработчик выбора фото
    const photoInput = document.getElementById('mod-photo-input');
    if (photoInput) {
        photoInput.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files);
            const currentCount = currentPhotoEvent.photos ?
                                  currentPhotoEvent.photos.length : 0;

            if (currentCount + files.length > 5) {
                alert(`Максимум 5 фото. Уже есть: ${currentCount}`);
                e.target.value = '';
                return;
            }

            for (const file of files) {
                if (file.size > 5 * 1024 * 1024) {
                    alert(`Файл "${file.name}" больше 5 МБ`);
                    continue;
                }

                if (!file.type.startsWith('image/')) {
                    alert(`Файл "${file.name}" не изображение`);
                    continue;
                }

                await uploadModeratorPhoto(file);
            }

            e.target.value = '';
        });
    }

    // Проверяем сохранённый пароль
        const savedPassword = localStorage.getItem('moderator_password');
    if (savedPassword) {
        document.getElementById('password-input').value = savedPassword;
        tryLogin();
    }
});


// ================================================================
// УТИЛИТЫ
// ================================================================

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(isoString) {
    if (!isoString) return '';
    try {
        const date = new Date(isoString);
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        return `${day}.${month}.${year} ${hours}:${minutes}`;
    } catch {
        return isoString;
    }
}