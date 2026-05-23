# Kanban Board

ระบบบริหารงานแบบ Kanban ที่รองรับการทำงานร่วมกัน การลากวาง Task, Tags,
ผู้รับผิดชอบงาน และการแจ้งเตือนภายในระบบ

## 1. API Documentation & Specifications

Backend พัฒนาด้วย **FastAPI** และใช้ **Pydantic v2** กำหนด Data Contract
สำหรับตรวจสอบ Request/Response อย่างเป็นระบบ เอกสาร API แบบ Interactive
เปิดใช้งานผ่าน Swagger UI ที่:

```text
http://localhost:8000/api/docs
```

Endpoint ที่เกี่ยวข้องกับ Board ต้องส่ง `Authorization: Bearer <access_token>`
และผู้ใช้งานต้องเป็นสมาชิกของ Board นั้น

| Endpoint | Payload ตัวอย่าง | พฤติกรรมสำคัญ |
| --- | --- | --- |
| `POST /api/v1/auth/register` | `{"email":"som@example.com","password":"strong-password","name":"Som"}` | สร้าง User และคืน `id`, `email`, `name`, `created_at` โดยไม่คืนรหัสผ่าน |
| `PATCH /api/v1/boards/{board_id}/tasks/{task_id}` | `{"description":""}` | Partial Update: สตริงว่างหรือ `null` จะล้าง `description` เป็น SQL `NULL`; ฟิลด์ที่ไม่ได้ส่งมาจะคงค่าเดิม |
| `POST /api/v1/boards/{board_id}/tags/seed` | `[{"name":"Bug","color":"#ff0000"},{"name":"Feature","color":"#00ff00"}]` | Batch Insert แบบ idempotent: Tag ชื่อเดิมใน Board จะไม่ถูกสร้างซ้ำ |

ตัวอย่าง Response หลังล้างคำอธิบาย Task:

```json
{
  "id": "176b17af-2ed2-4d95-aabb-a34e298ab460",
  "title": "ปรับปรุงหน้า Dashboard",
  "description": null,
  "position": 1
}
```

## 2. System Architecture & Performance Optimization

### High-Level Architecture

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite | User Interface, Drag & Drop interaction และ API consumption |
| Backend | FastAPI, Pydantic v2, SQLAlchemy Async | REST API, Authentication, Authorization และ Business Logic |
| Database | PostgreSQL, Alembic | Relational data, migrations และ transactional consistency |
| Runtime | Docker, Docker Compose | แยก service ของ Frontend, Backend และ Database ให้รันซ้ำได้อย่างสม่ำเสมอ |

โปรเจกต์จัดวางแบบ **Monorepo** โดยแยก `frontend/` และ `backend/` ชัดเจน
ข้อมูลลับ เช่น Database Password และ JWT Secret ถูกอ่านผ่าน `.env`
ซึ่งไม่ถูก commit และไม่ถูกส่งเข้า Docker image ด้วย `.dockerignore`

### Concurrency Handling

ระบบป้องกันลำดับ `position` ซ้ำเมื่อมีผู้ใช้งานหลายคนสร้างหรือย้ายข้อมูล
พร้อมกันด้วยกลไกต่อไปนี้:

- ใช้ Row-level Locking ด้วย `SELECT ... FOR UPDATE` บนตารางแม่:
  `Board` สำหรับการจัดลำดับ Column และ `Column` สำหรับการจัดลำดับ Task
- ใน flow การสร้าง Column/Task ระบบ Retry transaction อัตโนมัติสูงสุด
  **3 ครั้ง** เมื่อเกิด `IntegrityError` จากสถานการณ์แข่งขัน
- กำหนด PostgreSQL Unique Constraint แบบ
  `DEFERRABLE INITIALLY DEFERRED` สำหรับ `(board_id, position)` และ
  `(column_id, position)` เพื่อรับรองความไม่ซ้ำตอน commit ขณะที่ยังรองรับ
  การ Drag & Drop ที่ต้องสลับตำแหน่งชั่วคราวภายใน transaction

### Scalability Direction

หากปริมาณงานเพิ่มขึ้น สามารถแยก **Notification Service** ออกจาก Backend
เป็น Microservice และเชื่อมต่อผ่าน Message Broker เช่น **Redis Pub/Sub**
เพื่อประมวลผลการแจ้งเตือนแบบ asynchronous โดยไม่เพิ่ม latency ให้ request หลัก

## 3. Automated Testing & Code Quality

ระบบมี Automated Test ด้วย **Pytest** จำนวน **24 เคส** และผลการตรวจล่าสุด:

```text
24 passed
```

ขอบเขตสำคัญที่ได้รับการทดสอบ:

- Permission และ Authorization: สมาชิก Board เทียบกับผู้ใช้นอก Board
- Idempotency ของ `POST /tags/seed` เมื่อส่งข้อมูลซ้ำ
- Concurrency: จำลอง Concurrent Requests สำหรับการสร้าง Column และ Task
  เพื่อตรวจ parent-row locking และลำดับ position
- Edge Case ของ `PATCH Task`: ล้าง `description` ด้วย `""` หรือ `null`
  โดยไม่กระทบฟิลด์อื่น

คำสั่งรันทดสอบ:

```bash
cd backend
pytest -q
```

คำสั่งด้านบนต้องมี `TEST_DATABASE_URL` ใน local environment; สำหรับการรัน
ด้วย service ที่กำหนดค่าไว้ใน Docker Compose:

```bash
docker-compose exec -T backend pytest -q
```

## 4. ER Diagram

![ER Diagram](./docs/ER-Diagram.png)

## 5. วิธีรัน (Quick Start)

1. Clone repository

   ```bash
   git clone https://github.com/piruetaivilamas-Tim/kanban-board.git
   cd kanban-board
   ```

2. รัน Docker Compose

   ```bash
   docker-compose up --build
   ```

3. รัน database migration (ครั้งแรก)

   ```bash
   docker-compose exec backend alembic upgrade head
   ```

4. เปิดระบบ

   ```text
   Frontend  -> http://localhost:3000
   Backend   -> http://localhost:8000
   API Docs  -> http://localhost:8000/api/docs
   ```

## 6. เหตุผลที่เลือก Python + FastAPI

FastAPI รองรับ `async/await` ในตัว เหมาะกับระบบ Kanban Board
ที่มีผู้ใช้งานพร้อมกันหลายคน สร้าง Swagger documentation อัตโนมัติที่
`/api/docs` และใช้ Pydantic v2 เพื่อให้ Request/Response มี type safety สูง
จึงช่วยให้พัฒนา API ได้รวดเร็ว มีโครงสร้างชัดเจน และดูแลคุณภาพได้อย่างมีประสิทธิภาพ
