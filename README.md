# LiveEdit — AI-Powered Video Editor

[![Tests](https://github.com/clencyc/LiveEdit/actions/workflows/tests.yml/badge.svg)](https://github.com/clencyc/LiveEdit/actions/workflows/tests.yml)

LiveEdit is a full-stack AI-powered video editor for analyzing, editing, and generating video content. It combines a React frontend with a Flask backend, asynchronous Celery workers, and AI-powered creative tools.

The frontend also includes an **extensible AI provider architecture** that allows users to switch between supported AI providers through a shared interface and registry.

**Live app:** https://livedit.space

---

## Highlights

- **Multi-provider AI architecture:** Switch between Gemini, Gemma through the Gemini API, and locally hosted Gemma through Ollama.
- **Provider registry:** Register, retrieve, and manage AI providers through a shared interface.
- **Persistent provider selection:** Remember the selected provider using browser local storage.
- **Streaming AI chat:** Support token-by-token responses and request cancellation where implemented by the provider.
- **Video analysis:** Upload clips and receive summaries, key events, and editing suggestions.
- **AI video editing:** Generate edit plans and render single-clip or multi-clip projects.
- **Video ingestion:** Upload videos for querying, scene summaries, and video intelligence metadata.
- **AI Director:** Turn creative briefs into structured editing plans and rendered videos.
- **Image and video generation:** Use AI-powered creative generation features.
- **Workflow canvas:** Visually connect and organize creative steps.
- **Authentication and subscriptions:** Logto sign-in and Paystack payment integration.

## AI Provider Architecture

One of the key extensions in this branch is a provider-based architecture designed to make the frontend's AI functionality easier to extend.

Instead of tightly coupling chat functionality to one AI service, providers implement a shared `AIProvider` interface. A central registry manages provider registration, lookup, listing, and selection.

### Supported providers

| Provider | Implementation | Description |
|---|---|---|
| Gemini | Google Gemini API | Cloud-based AI chat and streaming |
| Gemma API | Google Gemini API | Gemma model accessed through Google's API |
| Gemma Local | Ollama | Locally hosted Gemma model |

### Architecture overview

```text
                 LiveEdit Frontend
                         |
                         v
                 AI Provider Registry
                         |
             +-----------+-----------+
             |           |           |
             v           v           v
          Gemini      Gemma API   Gemma Local
          Provider    Provider    (Ollama)
             |           |           |
             v           v           v
          Google      Google       Local
          Gemini      Gemini       Ollama
          API         API          Server
```

### Shared provider interface

Providers implement a common interface defined in:

`LiveEditFronten/services/ai/types.ts`

The interface defines:

- Provider identity and display name.
- Capability information.
- Availability checks.
- Standard chat functionality.
- Optional streaming chat functionality.
- Support for request cancellation through `AbortSignal`.

This allows the application to interact with different providers through a consistent contract.

### Provider registry

Located in:

`LiveEditFronten/services/ai/registry.ts`

The registry provides:

- `registerProvider()` — registers an AI provider.
- `getProvider()` — retrieves a provider by ID.
- `listProviders()` — returns registered providers.
- `getActiveProviderId()` — retrieves the selected provider.
- `setActiveProviderId()` — changes the active provider.

The selected provider is persisted using browser local storage:

`liveedit.ai-provider`

The default provider can also be configured using `VITE_DEFAULT_AI_PROVIDER`.

### Automatic provider registration

The provider entry point is:

`LiveEditFronten/services/ai/index.ts`

It registers the available providers when the AI service module is loaded:

```typescript
registerProvider(geminiProvider);
registerProvider(gemmaApiProvider);
registerProvider(gemmaProvider);
```

This keeps provider registration centralized and makes the architecture easier to extend.

### Adding another provider

The architecture is designed to support additional provider adapters.

A new provider can be added by:

1. Implementing the `AIProvider` interface.
2. Defining its identity and supported capabilities.
3. Implementing availability checks and chat functionality.
4. Adding streaming support if the provider supports it.
5. Registering the provider in `services/ai/index.ts`.

This approach separates provider-specific API communication from the application's shared AI interaction logic.

## Technology Stack

### Frontend
- React 19
- TypeScript
- Vite
- Google GenAI SDK
- React Router
- Framer Motion
- React Flow
- React Konva
- Three.js

### Backend
- Python
- Flask
- Gunicorn
- Celery
- Redis
- PostgreSQL

### AI and Media Processing
- Google Gemini
- Gemma
- Ollama
- Google Vertex AI
- FFmpeg
- MoviePy
- Google Cloud Storage

### Authentication and Payments
- Logto
- Paystack

## Application Architecture

```mermaid
flowchart LR
    User((User)) --> FE[React Frontend - Vite]

    FE --> Registry[AI Provider Registry]
    Registry --> Gemini[Gemini Provider]
    Registry --> GemmaAPI[Gemma API Provider]
    Registry --> Ollama[Local Gemma Provider]

    FE -->|HTTPS /api/* + Bearer token| API[Flask API]
    API -->|Verify JWT| Logto[Logto]
    API -->|Queue jobs| Redis[(Redis)]
    Worker[Celery Worker] -->|Consume jobs| Redis

    Worker --> AI[Gemini / Vertex AI]
    Worker --> FFmpeg[FFmpeg / MoviePy]

    API --> DB[(PostgreSQL)]
    Worker --> DB

    API --> Paystack[Paystack]
    API --> GCS[(Google Cloud Storage)]
```

**Asynchronous processing:** For resource-intensive tasks, the frontend sends a request to the Flask API. The backend stores the job, queues it through Celery, and returns a job ID. The frontend can then check the job status and retrieve the result when processing is complete.

## Project Structure

```text
LiveEdit/
│
├── LiveEditBackend/
│   ├── app.py
│   ├── ai_client.py
│   ├── logto_auth.py
│   ├── celery_config.py
│   ├── video_tasks.py
│   ├── video_director.py
│   ├── video_ingestion.py
│   ├── requirements.txt
│   └── tests/
│
├── LiveEditFronten/
│   ├── App.tsx
│   ├── index.tsx
│   ├── types.ts
│   ├── components/
│   ├── context/
│   ├── hooks/
│   ├── services/
│   │   ├── ai/
│   │   │   ├── index.ts
│   │   │   ├── registry.ts
│   │   │   ├── types.ts
│   │   │   └── providers/
│   │   │       ├── gemini.ts
│   │   │       ├── gemma.ts
│   │   │       └── gemmaApi.ts
│   │   ├── api.ts
│   │   ├── gemini.ts
│   │   └── videoIngestion.ts
│   └── package.json
│
├── docs/
├── README.md
├── LICENSE
├── DEPLOYMENT.md
└── TESTING.md
```

## Getting Started

### Prerequisites

Install the following before running the application:

- Python 3.11+
- Node.js 18+
- PostgreSQL
- Redis
- FFmpeg
- Logto account and application
- Gemini API access or Vertex AI configuration

For local Gemma inference, install Ollama and download a compatible model.

### 1. Clone the repository

```bash
git clone https://github.com/clencyc/LiveEdit.git
cd LiveEdit
```

### 2. Set up the backend

```bash
cd LiveEditBackend

python -m venv venv
```

Activate the virtual environment.

Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Linux/macOS:

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create your environment file from `.env.example` if available, or create `.env` manually using the configuration section below.

Start the backend:

```bash
python app.py
```

The development server runs at:

`http://localhost:5000`

### 3. Start the Celery worker

Open another terminal:

```bash
cd LiveEditBackend
```

Linux/macOS:

```bash
./start-celery.sh
```

The Celery worker is required for asynchronous video analysis and rendering.

### 4. Set up the frontend

Open another terminal:

```bash
cd LiveEditFronten

npm install
```

Create `.env.local` and configure the frontend environment variables.

Start the development server:

```bash
npm run dev
```

The frontend runs at:

`http://localhost:5173`

## Configuration

### Backend environment

Create `LiveEditBackend/.env`.

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection URL |
| `LOGTO_ENDPOINT` | Logto tenant endpoint |
| `LOGTO_APP_ID` | Logto application ID |
| `USE_VERTEX_AI` | Enables Vertex AI when set to `true` |
| `GEMINI_API_KEY` | Gemini API key when using API-key authentication |
| `VERTEX_PROJECT_ID` | Google Cloud project ID |
| `VERTEX_LOCATION` | Vertex AI location |
| `GEMINI_TEXT_MODEL` | Text model configuration |
| `GEMINI_VIDEO_MODEL` | Video model configuration |
| `GEMINI_IMAGE_MODEL` | Image generation model configuration |
| `GEMINI_API_TIMEOUT` | Gemini API timeout |
| `GCS_PROJECT_ID` | Google Cloud Storage project |
| `GCS_BUCKET_NAME` | Video storage bucket |
| `GCS_BUCKET_LOCATION` | Storage bucket location |
| `PAYSTACK_SECRET_KEY` | Paystack payment secret |
| `FRONTEND_URL` | Allowed frontend origin |
| `FRONTEND_URLS` | Additional allowed origins |
| `ENABLE_ANALYSIS_CACHE` | Enables analysis caching |
| `CACHE_TTL` | Cache expiration |
| `JOB_WORKDIR` | Shared job working directory |
| `PORT` | Backend server port |

For Vertex AI, configure Google Cloud credentials using `GOOGLE_APPLICATION_CREDENTIALS` or Application Default Credentials.

### Frontend environment

Create `LiveEditFronten/.env.local`.

| Variable | Description |
|---|---|
| `VITE_BACKEND_URL` | Backend base URL |
| `VITE_API_URL` | Alternative backend URL configuration |
| `VITE_LOGTO_ENDPOINT` | Logto tenant endpoint |
| `VITE_LOGTO_APP_ID` | Logto application ID |
| `VITE_GEMINI_API_KEY` | Gemini API key for browser-based AI features |
| `VITE_DEFAULT_AI_PROVIDER` | Default registered AI provider |
| `VITE_OLLAMA_URL` | Local Ollama server URL |
| `VITE_OLLAMA_MODEL` | Ollama model name |
| `VITE_GEMMA_MODEL` | Gemma model name for Gemini API |

Example provider configuration:

```env
VITE_DEFAULT_AI_PROVIDER=gemini

VITE_OLLAMA_URL=http://localhost:11434
VITE_OLLAMA_MODEL=your-installed-gemma-model

VITE_GEMMA_MODEL=your-gemma-model
```

For local Ollama usage, ensure the Ollama server is running and the configured model is available.

**Security note:** Vite exposes `VITE_*` variables in the browser bundle. Never place private backend secrets in frontend environment variables. Restrict browser-exposed API keys appropriately.

## Authentication

LiveEdit uses Logto for authentication.

Authenticated API requests must include:

```http
Authorization: Bearer <Logto access token>
```

The payment plans endpoint is an exception.

On first sign-in, the frontend communicates with the backend authentication session endpoint to create or link the user's LiveEdit account.

See `docs/LOGTO_AUTH.md` for additional configuration details.

## API Overview

All API routes are prefixed with `/api`, except `/health`.

| Area | Endpoints |
|---|---|
| Health | `GET /health` |
| Authentication | `GET /api/auth/session` |
| Chat and images | `POST /api/chat`, `POST /api/generate-image` |
| Audio effects | `GET /api/audio-effects`, `POST /api/audio-effects/import` |
| Video analysis | `POST /api/analyze-video` |
| Video editing | `POST /api/edit-video`, `POST /api/edit-multi` |
| Video jobs | `GET /api/video-jobs/<job_id>` |
| Job downloads | `GET /api/video-jobs/<job_id>/download` |
| Video ingestion | `/api/video-ingestion/*` |
| AI Director | `/api/video-director/*` |
| Payments | `/api/payments/*` |
| Account | `/api/user/subscription`, `/api/user/transactions` |
| Cache | `/api/cache/stats`, `/api/cache/clear` |

### Example: Analyze a video

```bash
curl -X POST http://localhost:5000/api/analyze-video \
  -H "Authorization: Bearer $TOKEN" \
  -F "video_file=@video.mp4" \
  -F "prompt=Suggest cuts to tighten this video"
```

The API returns a job ID that can be used to check processing status.

## Building and Verification

### Frontend production build

```bash
cd LiveEditFronten
npm run build
```

Preview the production build:

```bash
npm run preview
```

### Backend tests

```bash
cd LiveEditBackend

pip install pytest pytest-cov
pytest
```

See `TESTING.md` for the project's testing instructions.

## Deployment

### Backend

Build the backend Docker image using:

```text
LiveEditBackend/Dockerfile
```

The backend startup script runs the Celery worker and serves the Flask application using Gunicorn.

Configure the required production environment variables and ensure the frontend origin is allowed through CORS.

### Frontend

Build the frontend:

```bash
cd LiveEditFronten
npm run build
```

The frontend can be deployed to Vercel or Firebase Hosting using the included deployment configuration.

Set `VITE_BACKEND_URL` to the production backend URL at build time.

See `DEPLOYMENT.md` for the full deployment guide.

## Troubleshooting

| Problem | Possible solution |
|---|---|
| `DATABASE_URL not found` | Create `LiveEditBackend/.env` and configure the database connection. |
| Jobs remain queued | Check that Redis and the Celery worker are running. |
| Authentication errors | Verify the Logto endpoint, application ID, and frontend token handling. |
| CORS errors | Add the frontend origin to the backend's allowed origins. |
| Gemini startup errors | Check Vertex AI credentials or configure API-key authentication. |
| Ollama provider unavailable | Confirm Ollama is running and the configured model is installed. |
| Ollama connection errors | Check `VITE_OLLAMA_URL` and local server accessibility. |
| Gemma API errors | Verify the API key, model configuration, and API availability. |

## Contributing

Contributions and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test the affected functionality.
5. Submit a pull request describing your changes.

For additional guidance, see `CONTRIBUTING.md`.

## License

MIT License. See the [LICENSE](LICENSE) file.