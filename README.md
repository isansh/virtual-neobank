![[attachments/Pasted image 20261125124604.png]]![[attachments/Pasted image 20261125124604.png]]# virtual-neobank
Модель User
- `id` (INTEGER / UUID) — унікальний ідентифікатор
    
- `email` (STRING, unique)
    
- `password_hash` (STRING) — хешований пароль (не відкритий текст!)
    
- `full_name` (STRING) — ПІБ користувача
    
- `phone_number` (STRING) — номер телефону
    
- `kyc_status` (STRING) — `pending`, `verified`, `rejected` (для KYC)
    
- `created_at` (TIMESTAMP)
  
  Ендпоінти
- `POST /api/auth/register` — реєстрація нового акаунту
    
- `POST /api/auth/login` — вхід і отримання `JWT-токена`
    
- `GET /api/users/me` — отримання профілю поточного авторизованого користувача (потребує JWT в заголовку `Authorization: Bearer <token>`)
    
- `PUT /api/users/me` — оновлення даних профілю / проходження KYC

### Транзакції

Поля таблиці `transactions` і об’єкта транзакції у відповіді API

| Поле | Тип | Опис |
| --- | --- | --- |
| `id` | `integer` | Ідентифікатор транзакції |
| `sender_card_id` | `integer \| null` | Зовнішній ключ на `cards.id` картки відправника |
| `receiver_card_id` | `integer \| null` | Зовнішній ключ на `cards.id` картки отримувача |
| `sender_card_last4` | `string` | Останні чотири цифри номера картки відправника |
| `receiver_card_last4` | `string` | Останні чотири цифри номера картки отримувача |
| `amount` | `number` | Сума переказу у валюті карток |
| `description` | `string` | Призначення переказу |
| `status` | `string` | Статус операції. Успішний переказ має статус `completed` |
| `timestamp` | `datetime` | Час операції. API повертає його у форматі ISO 8601 (UTC) |

У перенесеному записі ID картки може бути `null`, якщо відповідної картки вже немає в базі.

Обидва ендпоінти потребують заголовка `Authorization: Bearer <token>`.

- `POST /api/transactions/transfer` — переказ між двома картками однієї валюти. Повертає об’єкт транзакції та статус `201 Created`. Поля JSON-запиту:
  - `sender_card_number` — номер картки відправника, рядок із 16 цифр.
  - `receiver_card_number` — номер картки отримувача, рядок із 16 цифр.
  - `amount` — додатна сума з не більше ніж двома десятковими знаками.
  - `description` — необов’язкове призначення переказу. Типове значення — «Переказ з картки на картку».
- `GET /api/transactions/history` — повертає список транзакцій за картками поточного користувача, від найновіших до найстаріших. Необов’язковий параметр запиту `tx_type` приймає `all` (типово), `incoming` або `outgoing`.

### Структура та призначення файлів (`backend/`)

- **`app/main.py`** — Головна точка входу в додаток. Ініціалізує FastAPI, створює таблиці в базі даних при запуску та підключає всі роутери (`auth` і `users`).
    
- **`app/core/database.py`** — Налаштування підключення до бази даних (SQLite). Створює engine, сесії БД та функцію-залежність `get_db()` для отримання доступу до БД у запитах.
    
- **`app/core/security.py`** — Модуль безпеки. Відповідає за хешування паролів (`bcrypt`), їх перевірку при вході, а також генерацію та декодування JWT-токенів.
    
- **`app/models/user.py`** — SQLAlchemy-модель `User`. Визначає структуру таблиці `users` у базі даних (поля `id`, `email`, `hashed_password`, `full_name`, `phone_number`, `kyc_status`, `created_at`).
    
- **`app/schemas/user.py`** — Pydantic-схеми (DTO). Валідують вхідні дані від клієнта (реєстрація, вхід, оновлення) та формують безпечну структуру відповіді (повертають дані користувача без хешу пароля).
    
- **`app/routers/deps.py`** — Залежності авторизації (Middleware/Dependency). Витягує JWT-токен із заголовка `Authorization: Bearer <token>`, перевіряє його та повертає об'єкт поточного залогіненого користувача (`get_current_user`).
    
- **`app/routers/auth.py`** — Роутер автентифікації. Містить ендпоінти реєстрації (`POST /api/auth/register`) та входу (`POST /api/auth/login`).
    
- **`app/routers/users.py`** — Роутер управління профілем. Містить ендпоінти отримання профілю поточного користувача (`GET /api/users/me`) та оновлення даних/KYC-статусу (`PUT /api/users/me`).
    
- **`requirements.txt`** — Список усіх необхідних Python-бібліотек (FastAPI, Uvicorn, SQLAlchemy, Passlib тощо) для швидкого розгортання проєкту.

Як я почала з цим роботу
клонуємо репозиторій, створюємо собі гілочку
```bash
git clone https://github.com/isansh/virtual-neobank.git
git checkout -b feature/auth-and-user-profile
```

далі пайтон в бекенді
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```
запуск свагера
```bash
uvicorn app.main:app --reload
```

![[photo_2026-11-25_12-47-29.jpg]]
![[2.jpg]]
