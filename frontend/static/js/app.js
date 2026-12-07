// ================================================================
// ГЛАВНЫЕ ПЕРЕМЕННЫЕ
// ================================================================

let map = null;
let userMarker = null;
let radiusCircle = null;
let eventMarkers = [];
let allEvents = [];
let moderatorVerified = false;

// Координаты по умолчанию (Минск) — используются, если геолокация недоступна
const DEFAULT_LAT = 53.9;
const DEFAULT_LNG = 27.56;


// ================================================================
// ИНИЦИАЛИЗАЦИЯ КАРТЫ
// ================================================================

function initMap(lat, lng) {
    // Если карта уже создана — просто центрируем
    if (map) {
        map.setView([lat, lng], 15);
        if (userMarker) userMarker.setLatLng([lat, lng]);
        updateRadiusCircle(lat, lng);
        loadEvents(lat, lng);
        return;
    }

    map = L.map('map').setView([lat, lng], 15);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
        maxZoom: 19
    }).addTo(map);

    // Пересчёт размеров после загрузки страницы (важно для мобильных)
    setTimeout(() => {
        if (map) map.invalidateSize();
    }, 300);

    // Пересчёт при повороте экрана / изменении окна
    window.addEventListener('resize', () => {
        if (map) map.invalidateSize();
    });

    // ============================================================
    // ПЕРЕТАСКИВАЕМЫЙ МАРКЕР ПОЛЬЗОВАТЕЛЯ
    // ============================================================
    userMarker = L.marker([lat, lng], {
        draggable: true,
        autoPan: true,
        icon: L.divIcon({
            className: 'user-marker-draggable',
            html: `
                <div style="
                    background: #2196F3;
                    width: 24px;
                    height: 24px;
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 0 15px rgba(33, 150, 243, 0.8);
                    cursor: grab;
                "></div>
            `,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        })
    }).addTo(map);

    userMarker.bindPopup(
        '<b>📍 Ваше местоположение</b><br>' +
        '<small>Перетащите маркер, чтобы увидеть события в другом месте</small>'
    );

    userMarker.on('dragstart', () => {
        userMarker.openPopup();
        const status = document.getElementById('status');
        if (status) {
            status.textContent = '🖐️ Отпустите маркер в нужном месте...';
            status.style.background = '#FFF3E0';
            status.style.color = '#F57C00';
        }
    });

    userMarker.on('dragend', (e) => {
        const newPos = e.target.getLatLng();
        const newLat = newPos.lat;
        const newLng = newPos.lng;

        updateRadiusCircle(newLat, newLng);
        loadEvents(newLat, newLng);

        const status = document.getElementById('status');
        if (status) {
            status.textContent = `📍 Позиция изменена вручную: ${newLat.toFixed(4)}, ${newLng.toFixed(4)}`;
            status.style.background = '#E3F2FD';
            status.style.color = '#1976D2';
        }

        try {
            localStorage.setItem('lastLat', newLat);
            localStorage.setItem('lastLng', newLng);
        } catch (e) { /* игнорируем */ }
    });

    // Клик по карте — перемещает маркер
    map.on('click', (e) => {
        const clickLat = e.latlng.lat;
        const clickLng = e.latlng.lng;

        userMarker.setLatLng([clickLat, clickLng]);
        updateRadiusCircle(clickLat, clickLng);
        loadEvents(clickLat, clickLng);

        const status = document.getElementById('status');
        if (status) {
            status.textContent = `📍 Перемещено по клику: ${clickLat.toFixed(4)}, ${clickLng.toFixed(4)}`;
            status.style.background = '#E3F2FD';
            status.style.color = '#1976D2';
        }
    });

    // Круг радиуса 1 км
    radiusCircle = L.circle([lat, lng], {
        color: '#2196F3',
        fillColor: '#2196F3',
        fillOpacity: 0.1,
        radius: 1000
    }).addTo(map);

    loadEvents(lat, lng);
}


// ================================================================
// ОБНОВЛЕНИЕ КРУГА РАДИУСА
// ================================================================

function updateRadiusCircle(lat, lng) {
    if (!map) return;

    if (radiusCircle) {
        map.removeLayer(radiusCircle);
    }

    radiusCircle = L.circle([lat, lng], {
        color: '#2196F3',
        fillColor: '#2196F3',
        fillOpacity: 0.1,
        radius: 1000
    }).addTo(map);
}


// ================================================================
// ЗАГРУЗКА СОБЫТИЙ
// ================================================================

async function loadEvents(lat, lng) {
    try {
        const response = await fetch(
            `/api/events/nearby?lat=${lat}&lng=${lng}&radius=1`
        );
        const data = await response.json();

        allEvents = data.events;

        const status = document.getElementById('status');
        if (status) {
            status.textContent = `✅ Найдено событий рядом: ${data.count}`;
        }

        displayEvents(allEvents);
        addMarkersToMap(allEvents);

    } catch (error) {
        const status = document.getElementById('status');
        if (status) {
            status.textContent = '❌ Ошибка загрузки событий';
        }
        console.error('Ошибка:', error);
    }
}


// ================================================================
// ОТОБРАЖЕНИЕ СПИСКА СОБЫТИЙ
// ================================================================

function displayEvents(events) {
    const container = document.getElementById('events-container');
    if (!container) return;

    if (events.length === 0) {
        container.innerHTML =
            '<div class="no-events">📍 Рядом пока нет известных событий</div>';
        return;
    }

    container.innerHTML = events.map(event => {
        let photosHtml = '';
        if (event.photos && event.photos.length > 0) {
            photosHtml = `
                <div class="event-photos">
                    ${event.photos.map(photo =>
                        `<img src="/uploads/${photo}"
                              alt="Фото"
                              onclick="openPhotoViewer('/uploads/${photo}')"
                              loading="lazy" />`
                    ).join('')}
                </div>
            `;
        }

        return `
            <div class="event-card ${event.category}">
                <div class="event-category category-${event.category}">
                    ${getCategoryLabel(event.category)}
                </div>
                <div class="event-title">${event.title}</div>
                ${photosHtml}
                <div class="event-description">${event.description}</div>
                <div class="event-distance">
                    📍 ${(event.distance * 1000).toFixed(0)} м от вас
                </div>
            </div>
        `;
    }).join('');
}


// ================================================================
// НАЗВАНИЕ КАТЕГОРИИ
// ================================================================

function getCategoryLabel(category) {
    const labels = {
        'confirmed': '✅ Подтверждено',
        'probable': '⚠️ Требует проверки',
        'unconfirmed': '❓ Не подтверждено'
    };
    return labels[category] || category;
}


// ================================================================
// МАРКЕРЫ НА КАРТЕ
// ================================================================

function addMarkersToMap(events) {
    if (!map) return;

    eventMarkers.forEach(m => map.removeLayer(m));
    eventMarkers = [];

    const colors = {
        'confirmed': '#2E7D32',
        'probable': '#F57C00',
        'unconfirmed': '#D32F2F'
    };

    events.forEach(event => {
        const marker = L.circleMarker(
            [event.latitude, event.longitude],
            {
                radius: 10,
                fillColor: colors[event.category],
                color: 'white',
                weight: 2,
                opacity: 1,
                fillOpacity: 0.9
            }
        ).addTo(map);

        marker.bindPopup(`
            <b>${event.title}</b><br>
            ${event.description}<br>
            <small><b>${getCategoryLabel(event.category)}</b></small>
        `);

        eventMarkers.push(marker);
    });
}


// ================================================================
// ФИЛЬТРАЦИЯ
// ================================================================

function applyFilters() {
    const showConfirmed = document.getElementById('filter-confirmed').checked;
    const showProbable = document.getElementById('filter-probable').checked;
    const showUnconfirmed = document.getElementById('filter-unconfirmed').checked;

    const filtered = allEvents.filter(event => {
        if (event.category === 'confirmed') return showConfirmed;
        if (event.category === 'probable') return showProbable;
        if (event.category === 'unconfirmed') return showUnconfirmed;
        return true;
    });

    displayEvents(filtered);
    addMarkersToMap(filtered);
}


// ================================================================
// МОДАЛЬНОЕ ОКНО: ОТКРЫТИЕ / ЗАКРЫТИЕ
// ================================================================

function openModal() {
    const modal = document.getElementById('modal-add');
    if (!modal) return;

    modal.classList.add('active');

    if (userMarker) {
        const latlng = userMarker.getLatLng();
        const latInput = document.getElementById('event-lat');
        const lngInput = document.getElementById('event-lng');
        if (latInput) latInput.value = latlng.lat.toFixed(4);
        if (lngInput) lngInput.value = latlng.lng.toFixed(4);
    }

    const titleEl = document.getElementById('event-title');
    const descEl = document.getElementById('event-description');
    const dateEl = document.getElementById('event-date');
    const sourceEl = document.getElementById('event-source');

    if (titleEl) titleEl.value = '';
    if (descEl) descEl.value = '';
    if (dateEl) dateEl.value = '';
    if (sourceEl) sourceEl.value = 'user_story';

    const msg = document.getElementById('form-message');
    if (msg) {
        msg.className = 'form-message';
        msg.textContent = '';
    }

    const savedPassword = localStorage.getItem('moderator_password');
    const passwordBlock = document.getElementById('moderator-password-block');
    const passwordInput = document.getElementById('moderator-password');

    if (savedPassword && passwordBlock && passwordInput) {
        const modRadio = document.querySelector('input[name="user-role"][value="moderator"]');
        if (modRadio) modRadio.checked = true;
        passwordBlock.style.display = 'block';
        passwordInput.value = savedPassword;
        moderatorVerified = true;

        const statusDiv = document.getElementById('moderator-status');
        if (statusDiv) {
            statusDiv.textContent = '✅ Пароль верный';
            statusDiv.className = 'moderator-status success';
        }
    }
}


function closeModal() {
    const modal = document.getElementById('modal-add');
    if (modal) modal.classList.remove('active');
}


// ================================================================
// ИСПОЛЬЗОВАТЬ МОЁ МЕСТОПОЛОЖЕНИЕ
// ================================================================

function useMyLocation() {
    if (!userMarker) {
        alert('Ваше местоположение ещё не определено');
        return;
    }

    const latlng = userMarker.getLatLng();
    const latInput = document.getElementById('event-lat');
    const lngInput = document.getElementById('event-lng');
    if (latInput) latInput.value = latlng.lat.toFixed(4);
    if (lngInput) lngInput.value = latlng.lng.toFixed(4);
}


// ================================================================
// ПРОВЕРКА ПАРОЛЯ МОДЕРАТОРА
// ================================================================

async function verifyModeratorPassword(pwd) {
    const statusDiv = document.getElementById('moderator-status');
    if (statusDiv) {
        statusDiv.textContent = '⏳ Проверка...';
        statusDiv.className = 'moderator-status';
    }

    try {
        const response = await fetch('/api/check-moderator', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({password: pwd})
        });

        const data = await response.json();

        if (data.success) {
            if (statusDiv) {
                statusDiv.textContent = '✅ Пароль верный';
                statusDiv.className = 'moderator-status success';
            }
            moderatorVerified = true;
            localStorage.setItem('moderator_password', pwd);
        } else {
            if (statusDiv) {
                statusDiv.textContent = '❌ Неверный пароль';
                statusDiv.className = 'moderator-status error';
            }
            moderatorVerified = false;
            localStorage.removeItem('moderator_password');
        }
    } catch (error) {
        if (statusDiv) {
            statusDiv.textContent = '❌ Ошибка соединения';
            statusDiv.className = 'moderator-status error';
        }
        moderatorVerified = false;
    }
}


// ================================================================
// ОТПРАВКА ФОРМЫ (ДОБАВЛЕНИЕ СОБЫТИЯ)
// ================================================================

async function submitEvent() {
    const titleEl = document.getElementById('event-title');
    const descEl = document.getElementById('event-description');
    const dateEl = document.getElementById('event-date');
    const sourceEl = document.getElementById('event-source');
    const latEl = document.getElementById('event-lat');
    const lngEl = document.getElementById('event-lng');
    const msg = document.getElementById('form-message');

    const title = titleEl ? titleEl.value.trim() : '';
    const description = descEl ? descEl.value.trim() : '';
    const date = dateEl ? dateEl.value.trim() : '';
    const source = sourceEl ? sourceEl.value : 'user_story';
    const lat = latEl ? parseFloat(latEl.value) : NaN;
    const lng = lngEl ? parseFloat(lngEl.value) : NaN;

    const roleRadio = document.querySelector('input[name="user-role"]:checked');
    const role = roleRadio ? roleRadio.value : 'guest';

    if (!title || title.length < 3) {
        msg.className = 'form-message error';
        msg.textContent = '❌ Введите название (минимум 3 символа)';
        return;
    }

    if (!description || description.length < 20) {
        msg.className = 'form-message error';
        msg.textContent = '❌ Введите подробное описание (минимум 20 символов)';
        return;
    }

    if (isNaN(lat) || isNaN(lng)) {
        msg.className = 'form-message error';
        msg.textContent = '❌ Укажите координаты (нажмите "Моё место")';
        return;
    }

    let moderatorPassword = '';
    if (role === 'moderator') {
        const pwdInput = document.getElementById('moderator-password');
        moderatorPassword = pwdInput ? pwdInput.value.trim() : '';

        if (!moderatorPassword) {
            msg.className = 'form-message error';
            msg.textContent = '❌ Введите пароль модератора';
            return;
        }

        if (!moderatorVerified) {
            msg.className = 'form-message info';
            msg.textContent = '⏳ Проверка пароля...';
            await verifyModeratorPassword(moderatorPassword);

            if (!moderatorVerified) {
                msg.className = 'form-message error';
                msg.textContent = '❌ Неверный пароль модератора';
                return;
            }
        }
    }

    msg.className = 'form-message info';
    msg.textContent = '⏳ Отправляем...';

    try {
        const body = {
            title: title,
            description: description,
            date: date,
            source: source,
            latitude: lat,
            longitude: lng,
            photos: []
        };

        if (moderatorPassword) {
            body.moderator_password = moderatorPassword;
        }

        const response = await fetch('/api/events', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(body)
        });

        const data = await response.json();

        if (response.ok && data.success) {
            msg.className = 'form-message success';
            msg.textContent = data.message +
                `\n🎯 Категория: ${data.verification.label}` +
                `\n📊 Вероятность: ${(data.verification.probability * 100).toFixed(1)}%`;

            setTimeout(() => {
                closeModal();
                if (userMarker) {
                    const latlng = userMarker.getLatLng();
                    loadEvents(latlng.lat, latlng.lng);
                }
            }, 2500);
        } else {
            msg.className = 'form-message error';
            msg.textContent = '❌ ' + (data.error || 'Не удалось добавить событие');
        }
    } catch (error) {
        msg.className = 'form-message error';
        msg.textContent = '❌ Ошибка соединения: ' + error.message;
    }
}


// ================================================================
// СТАТИСТИКА
// ================================================================

async function showStats() {
    const panel = document.getElementById('stats-panel');
    if (!panel) return;

    if (panel.style.display === 'block') {
        panel.style.display = 'none';
        return;
    }

    try {
        const response = await fetch('/api/stats');
        const data = await response.json();

        const content = document.getElementById('stats-content');
        if (content) {
            content.innerHTML = `
                <div class="stat-row">
                    <span>📚 Всего событий:</span>
                    <span class="stat-value">${data.total}</span>
                </div>
                <div class="stat-row">
                    <span>✅ Подтверждённых:</span>
                    <span class="stat-value">${data.confirmed}</span>
                </div>
                <div class="stat-row">
                    <span>⚠️ Требует проверки:</span>
                    <span class="stat-value">${data.probable}</span>
                </div>
                <div class="stat-row">
                    <span>❓ Не подтверждённых:</span>
                    <span class="stat-value">${data.unconfirmed}</span>
                </div>
            `;
        }

        panel.style.display = 'block';
    } catch (error) {
        alert('Ошибка загрузки статистики');
    }
}


// ================================================================
// ОБНОВЛЕНИЕ ГЕОЛОКАЦИИ ПО КНОПКЕ
// ================================================================

function refreshLocation() {
    const btn = document.getElementById('btn-refresh');
    const status = document.getElementById('status');

    if (btn) {
        btn.classList.add('loading');
        btn.disabled = true;
    }

    if (status) {
        status.textContent = '🔄 Обновляем ваше местоположение...';
        status.style.background = '#FFF3E0';
        status.style.color = '#F57C00';
    }

    if (!navigator.geolocation) {
        if (status) {
            status.textContent = '❌ Ваш браузер не поддерживает геолокацию';
            status.style.background = '#FFEBEE';
            status.style.color = '#D32F2F';
        }
        if (btn) {
            btn.classList.remove('loading');
            btn.disabled = false;
        }
        return;
    }

    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const accuracy = Math.round(position.coords.accuracy);

            if (!map) {
                initMap(lat, lng);
            } else {
                userMarker.setLatLng([lat, lng]);
                updateRadiusCircle(lat, lng);
                map.setView([lat, lng], 15);
                loadEvents(lat, lng);
            }

            if (status) {
                status.textContent = `✅ Местоположение обновлено (точность: ${accuracy} м)`;
                status.style.background = '#E8F5E9';
                status.style.color = '#2E7D32';
            }

            if (btn) {
                btn.classList.remove('loading');
                btn.disabled = false;
            }
        },
        (error) => {
            let errorMessage = '❌ Не удалось определить местоположение';

            switch (error.code) {
                case error.PERMISSION_DENIED:
                    errorMessage = '❌ Вы запретили доступ к геолокации';
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMessage = '❌ Информация о местоположении недоступна';
                    break;
                case error.TIMEOUT:
                    errorMessage = '❌ Время ожидания истекло. Попробуйте ещё раз.';
                    break;
                default:
                    errorMessage = '❌ Ошибка: ' + error.message;
            }

            if (status) {
                status.textContent = errorMessage;
                status.style.background = '#FFEBEE';
                status.style.color = '#D32F2F';
            }

            if (btn) {
                btn.classList.remove('loading');
                btn.disabled = false;
            }
        },
        {
            enableHighAccuracy: false,
            timeout: 30000,
            maximumAge: 60000
        }
    );
}


// ================================================================
// ПРОСМОТР ФОТО НА ВЕСЬ ЭКРАН
// ================================================================

function openPhotoViewer(src) {
    let viewer = document.getElementById('photo-viewer');

    if (!viewer) {
        viewer = document.createElement('div');
        viewer.id = 'photo-viewer';
        viewer.style.cssText = `
            display: none;
            position: fixed;
            z-index: 10000;
            left: 0; top: 0;
            width: 100%; height: 100%;
            background: rgba(0, 0, 0, 0.95);
            align-items: center;
            justify-content: center;
        `;
        viewer.innerHTML = `
            <span onclick="closePhotoViewer()"
                  style="position:absolute; top:20px; right:30px;
                         color:white; font-size:40px; font-weight:bold;
                         cursor:pointer; line-height:1;">×</span>
            <img id="photo-viewer-img" src=""
                 style="max-width:95%; max-height:95%; object-fit:contain;" />
        `;
        viewer.addEventListener('click', (e) => {
            if (e.target.id === 'photo-viewer') closePhotoViewer();
        });
        document.body.appendChild(viewer);
    }

    document.getElementById('photo-viewer-img').src = src;
    viewer.style.display = 'flex';
}


function closePhotoViewer() {
    const viewer = document.getElementById('photo-viewer');
    if (viewer) viewer.style.display = 'none';
}


// ================================================================
// ИНИЦИАЛИЗАЦИЯ ПРИ ЗАГРУЗКЕ СТРАНИЦЫ
// ================================================================

document.addEventListener('DOMContentLoaded', () => {

    // 1. СРАЗУ создаём карту с координатами по умолчанию (Минск).
    //    Это гарантирует, что карта видна даже без геолокации.
    initMap(DEFAULT_LAT, DEFAULT_LNG);

    // 2. Если геолокация доступна — пытаемся получить реальные координаты
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                const accuracy = Math.round(position.coords.accuracy);

                if (userMarker) userMarker.setLatLng([lat, lng]);
                updateRadiusCircle(lat, lng);
                if (map) map.setView([lat, lng], 15);
                loadEvents(lat, lng);

                const status = document.getElementById('status');
                if (status) {
                    status.textContent = `✅ Местоположение определено (точность: ${accuracy} м)`;
                    status.style.background = '#E8F5E9';
                    status.style.color = '#2E7D32';
                }
            },
            (error) => {
                const status = document.getElementById('status');
                if (status) {
                    status.textContent = '📍 Геолокация недоступна. Перетащите маркер вручную.';
                    status.style.background = '#FFF3E0';
                    status.style.color = '#F57C00';
                }
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 60000
            }
        );
    }

    // 3. Фильтры
    const filterConfirmed = document.getElementById('filter-confirmed');
    const filterProbable = document.getElementById('filter-probable');
    const filterUnconfirmed = document.getElementById('filter-unconfirmed');

    if (filterConfirmed) filterConfirmed.addEventListener('change', applyFilters);
    if (filterProbable) filterProbable.addEventListener('change', applyFilters);
    if (filterUnconfirmed) filterUnconfirmed.addEventListener('change', applyFilters);

    // 4. Кнопки
    const btnAdd = document.getElementById('btn-add');
    if (btnAdd) btnAdd.addEventListener('click', openModal);

    const btnStats = document.getElementById('btn-stats');
    if (btnStats) btnStats.addEventListener('click', showStats);

    const btnRefresh = document.getElementById('btn-refresh');
    if (btnRefresh) btnRefresh.addEventListener('click', refreshLocation);

    // 5. Закрытие модального окна по клику на фон
    const modalAdd = document.getElementById('modal-add');
    if (modalAdd) {
        modalAdd.addEventListener('click', (e) => {
            if (e.target.id === 'modal-add') closeModal();
        });
    }

    // 6. Роль: гость / модератор
    const roleRadios = document.querySelectorAll('input[name="user-role"]');
    const passwordBlock = document.getElementById('moderator-password-block');
    const passwordInput = document.getElementById('moderator-password');
    const statusDiv = document.getElementById('moderator-status');

    if (passwordBlock && passwordInput) {
        const savedPassword = localStorage.getItem('moderator_password');
        if (savedPassword) {
            const modRadio = document.querySelector('input[name="user-role"][value="moderator"]');
            if (modRadio) modRadio.checked = true;
            passwordBlock.style.display = 'block';
            passwordInput.value = savedPassword;
            verifyModeratorPassword(savedPassword);
        }

        roleRadios.forEach(radio => {
            radio.addEventListener('change', (e) => {
                if (e.target.value === 'moderator') {
                    passwordBlock.style.display = 'block';
                    if (statusDiv) {
                        statusDiv.textContent = '';
                        statusDiv.className = 'moderator-status';
                    }
                } else {
                    passwordBlock.style.display = 'none';
                    if (statusDiv) {
                        statusDiv.textContent = '';
                        statusDiv.className = 'moderator-status';
                    }
                    moderatorVerified = false;
                }
            });
        });

        passwordInput.addEventListener('blur', () => {
            const pwd = passwordInput.value.trim();
            if (pwd) verifyModeratorPassword(pwd);
        });

        passwordInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const pwd = passwordInput.value.trim();
                if (pwd) verifyModeratorPassword(pwd);
            }
        });
    }
});
