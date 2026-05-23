from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import auth, boards, columns, notifications, tags, tasks

app = FastAPI(
    title="Kanban Board API",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(boards.router, prefix="/api/v1/boards", tags=["Boards"])
app.include_router(columns.router, prefix="/api/v1/boards", tags=["Columns"])
app.include_router(tasks.router, prefix="/api/v1/boards", tags=["Tasks"])
app.include_router(tags.router, prefix="/api/v1/boards", tags=["Tags"])
app.include_router(
    notifications.router,
    prefix="/api/v1/notifications",
    tags=["Notifications"],
)


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok"}
