# Attendance Tracer

Attendance Tracer is a learning project for managing classes, student enrollment, and attendance. It consists of a React/Vite web client, a Node.js/Express REST API, and a MongoDB database. The API uses JSON Web Tokens (JWTs) to authenticate users and role checks to separate teacher and student operations.

This README is both a setup guide and a project walkthrough. It covers local development, the API, Docker, Docker Hub, Kubernetes, troubleshooting, and points you can use to explain the design in a project discussion.

## What the application does

- Users can sign up and log in as students or teachers.
- Teachers can create, list, update, and delete their classes.
- Students can browse active classes and enroll in them.
- Teachers can mark or update a student's attendance for the current day.
- Students can view their attendance history.
- Teachers can view a daily class summary and export attendance as JSON or CSV.
- The API provides interactive OpenAPI/Swagger documentation.

## Technology overview

| Component | Technology | Responsibility |
| --- | --- | --- |
| Web client | React, Vite | Login/signup and role-specific teacher/student screens |
| API | Node.js, Express | HTTP routes, middleware, validation, and response formatting |
| Database | MongoDB, Mongoose | Persist users, classes, enrollments, and attendance |
| Authentication | JSON Web Token, bcrypt | Issue/verify bearer tokens and hash passwords |
| API documentation | OpenAPI 3, Swagger UI | Describe and interact with the HTTP API |
| Containerization | Docker, Docker Compose | Build images and run the local multi-service stack |
| Orchestration | Kubernetes | Run API/client replicas and provide database storage and service networking |

## Requirements

For local development:

- Node.js 20 or newer and npm
- MongoDB, either installed locally or provided by Docker Compose

For the container and cluster sections:

- Docker Desktop or Docker Engine with the Compose plugin
- A Docker Hub account to publish images
- `kubectl` and a running Kubernetes cluster, such as Docker Desktop Kubernetes, Minikube, or kind

Check the installed tools:

```powershell
node --version
npm --version
docker --version
docker compose version
kubectl version --client
```

## Run locally without Docker

### 1. Install API dependencies

Run these commands from the repository root:

```powershell
npm install
```

### 2. Configure the API

Create a `.env` file in the repository root:

```env
PORT=4000
MONGO_URL=mongodb://127.0.0.1:27017/attendance-tracer
JWT_SECRET_KEY=replace-with-a-private-random-secret
```

| Variable | Purpose | Default/notes |
| --- | --- | --- |
| `PORT` | Port used by the API server | `4000` |
| `MONGO_URL` | MongoDB connection URI | The application entry point defaults to `mongodb://mongodb:27017/attendance-tracer`; set this to `127.0.0.1` for a MongoDB instance running directly on your computer. |
| `JWT_SECRET_KEY` | Secret used to sign and verify JWTs | Set a long, random value. Do not commit `.env` or share this value. |

To generate a random secret in PowerShell, run:

```powershell
node -p "require('crypto').randomBytes(32).toString('hex')"
```

Copy the printed value into your local root `.env` file. That file is ignored by Git and excluded from the backend Docker build context. The client also ignores `client/.env` in Git; do not put secrets there because Vite exposes `VITE_` variables to browser code.

### 3. Start MongoDB, then start the API

Make sure the MongoDB service is running and reachable at `MONGO_URL`, then run:

```powershell
npm start
```

The `start` script uses Nodemon to run `server.js`. The server connects to MongoDB before it starts accepting HTTP requests. By default, the API is at `http://localhost:4000`.

### 4. Start the web client

In another terminal:

```powershell
Set-Location .\client
npm install
npm run dev
```

The Vite development server is normally available at `http://localhost:5173`. The client defaults to calling `http://localhost:4000/api`. If the API is at a different address, create `client/.env` with:

```env
VITE_API_URL=http://localhost:4000/api
```

`VITE_API_URL` is used by the browser-side client. A `VITE_` variable is included in client code, so it must never contain a password, token-signing key, or other secret.

## API reference and Swagger

When the API is running, open:

- Swagger UI: `http://localhost:4000/api-docs`
- OpenAPI JSON document: `http://localhost:4000/api-docs.json`

In Swagger UI, expand an operation to see its parameters, body schema, responses, and examples. For protected operations, select **Authorize** and enter the JWT returned from signup or login. Enter the token itself; Swagger UI applies the `Bearer` authorization scheme.

The API base path is `http://localhost:4000`. All API endpoints are listed below.

## Authentication and roles

### Sign up and log in

`POST /api/auth/signup` accepts `userName`, `name`, `email`, and `password`; `role` is optional and defaults to `STUDENT`. `POST /api/auth/login` accepts `userName` and `password`.

Both operations return a user object containing a JWT. Passwords are hashed with bcrypt before persistence. The client stores the token in browser local storage and sends it on protected requests:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

### Roles

| Role | Intended permissions |
| --- | --- |
| `STUDENT` | Browse active classes, enroll, view enrollments, and view personal attendance history |
| `TEACHER` | Manage their own classes and manage attendance for those classes |

The signup endpoint currently accepts a `role` in the request. This is convenient for a class demo, but it means a public production signup must not be allowed to self-assign the `TEACHER` role. A production design should assign teacher privileges through an administrator or a trusted invitation workflow.

### How protected requests work

1. The client sends the JWT in the `Authorization` header.
2. `verifyToken` verifies it with `JWT_SECRET_KEY` and adds the decoded user to the request.
3. Role middleware checks whether the endpoint permits that user's role.
4. The route's controller calls application services and returns a JSON response.

Treat JWTs like passwords: do not paste them into public issues, commit them, or share them.

## API endpoints

All successful JSON responses use this envelope:

```json
{
  "status": "SUCCESS",
  "message": "Operation completed successfully",
  "statusCode": 200,
  "data": {}
}
```

Errors use the same top-level keys; `message` describes the problem, and `data` is null. Validation failures may return a list of validation messages.

### Authentication

| Method | Endpoint | Auth/role | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public | Create an account and return a JWT |
| `POST` | `/api/auth/login` | Public | Verify credentials and return a JWT |

Example signup request:

```json
{
  "userName": "student1",
  "name": "Student One",
  "email": "student@example.com",
  "password": "secret123",
  "role": "STUDENT"
}
```

Password length is validated as 6–12 characters by the signup middleware.

Example login request:

```json
{
  "userName": "student1",
  "password": "secret123"
}
```

### Classes

| Method | Endpoint | Auth/role | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/classes?page=1&limit=10` | Teacher | List classes owned by the signed-in teacher |
| `POST` | `/api/classes/create` | Teacher | Create a class |
| `GET` | `/api/classes/{code}` | Valid JWT | Look up a class using the signed-in user's ID; intended for its teacher |
| `PATCH` | `/api/classes/edit/{code}` | Teacher | Update class details |
| `DELETE` | `/api/classes/delete/{code}` | Teacher | Delete a class |

Pagination defaults to page `1` and limit `10`. Class creation requires `className`, `description`, `code`, and a non-empty `schedule`. A schedule entry has a weekday and 24-hour `HH:mm` start/end times. Class status is `ACTIVE` or `INACTIVE` and defaults to `ACTIVE`.

Example create-class request:

```json
{
  "className": "Backend Development",
  "description": "Node.js and API development",
  "code": "BACKEND101",
  "schedule": [
    {
      "dayOfWeek": "Monday",
      "startTime": "09:00",
      "endTime": "11:00"
    }
  ]
}
```

`PATCH /api/classes/edit/{code}` accepts any subset of `className`, `description`, `code`, `schedule`, and `status`.

### Student operations

| Method | Endpoint | Auth/role | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/students/classes?page=1&limit=10` | Student | List active classes available to enroll in |
| `GET` | `/api/students?page=1&limit=10` | Student | List the signed-in student's enrollments |
| `POST` | `/api/students/{code}` | Student | Enroll in an active class; no body is required |
| `GET` | `/api/students/my_history?page=1&limit=10` | Student | List the signed-in student's attendance history |

An enrollment request returns `400` if the student is already enrolled and `404` if the requested active class does not exist.

### Teacher attendance operations

| Method | Endpoint | Auth/role | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/teachers` | Teacher | Mark a student's attendance for today |
| `PATCH` | `/api/teachers/{classCode}/attendance/{studentId}` | Teacher | Update today's attendance for that student |
| `GET` | `/api/teachers/{classCode}/daily?date=YYYY-MM-DD` | Teacher | Get a daily summary; date is optional and defaults to today |
| `GET` | `/api/teachers/export/{classCode}?date=YYYY-MM-DD&format=json` | Teacher | Export daily attendance as JSON or CSV |

Attendance status is `PRESENT` or `ABSENT`; `participation` is from 0 to 5 and defaults to 0 when marking attendance. The student must be enrolled in the class. Attendance can only be marked once per student, class, and day; today's existing record can be updated.

Example mark-attendance request:

```json
{
  "studentId": "STUDENT_USER_ID",
  "status": "PRESENT",
  "participation": 5,
  "classCode": "BACKEND101",
  "notes": "Good participation"
}
```

Example daily summary:

```text
GET /api/teachers/BACKEND101/daily?date=2026-09-26
```

Example JSON and CSV exports:

```text
GET /api/teachers/export/BACKEND101?format=json&date=2026-09-26
GET /api/teachers/export/BACKEND101?format=csv&date=2026-09-26
```

`format` defaults to `json`. CSV responses use the `text/csv` content type and include a suggested filename in `Content-Disposition`.

## Data model

MongoDB stores four main document types:

| Model | Important fields | Relationship/use |
| --- | --- | --- |
| User | `userName`, `name`, `email`, hashed `password`, `role` | Represents a student or teacher |
| Class | `teacher`, `className`, `description`, unique `code`, `schedule`, `status`, `createdAt` | Owned by a teacher; class code identifies it in enrollment and attendance records |
| Enrollment | `student`, `class`, `enrollmentDate` | Connects a student to a class |
| Attendance | `class`, `student`, `date`, `status`, `participationScore`, `markedBy`, `notes` | Records a student's attendance for a class and day |

Mongoose defines the document schemas and validations. Repositories perform database queries; services apply application rules before calling repositories. Attendance records have a unique index on student, class, and date to prevent duplicates for the same day.

## Application structure and request flow

```text
Browser (React/Vite)
        |
        | HTTP + JSON + optional Bearer JWT
        v
Express routes -> middleware -> controllers -> services -> repositories -> Mongoose
                                                                    |
                                                                    v
                                                                 MongoDB
```

The backend separates responsibilities into layers:

1. **Router** — maps an HTTP method and URL to middleware and a controller.
2. **Middleware** — parses JSON, checks JWTs and roles, and validates selected request bodies.
3. **Controller** — reads request parameters/body, calls a service, and formats the HTTP response.
4. **Service** — applies business rules, such as class ownership, enrollment checks, and duplicate attendance checks.
5. **Repository** — performs Mongoose reads, writes, population, and pagination.
6. **Model** — defines MongoDB document fields, validation, and indexes.

The React client centralizes HTTP calls in `client/src/api.js`. It attaches the stored JWT and translates non-success HTTP responses into client errors. The API's Express app is configured in `src/index.js`; `server.js` connects to MongoDB and starts the HTTP listener.

```text
attendance-tracer/
|-- server.js                     # Connect to MongoDB and start the API
|-- Dockerfile                    # Backend container image
|-- docker-compose.yml            # Local frontend + API + MongoDB stack
|-- src/
|   |-- index.js                  # Express setup and API route mounting
|   |-- swagger.js                # OpenAPI specification
|   |-- config/                   # MongoDB connection setup
|   |-- controller/               # HTTP handlers and response formatting
|   |-- middleware/               # JWT, roles, and request validation
|   |-- model/                    # Mongoose schemas
|   |-- repository/               # Database access
|   |-- router/                   # API endpoint definitions
|   |-- service/                  # Business logic
|   `-- utils/                    # Tokens, statuses, and error helpers
|-- client/
|   |-- Dockerfile                # Frontend development container
|   `-- src/                      # React UI and API client
`-- k8s/
    `-- attendance-tracer.yaml    # Kubernetes storage, deployments, and services
```

## Docker Compose: run the whole application locally

Docker Compose starts three containers:

| Compose service | Container role | Local address |
| --- | --- | --- |
| `frontend` | Vite development server | `http://localhost:5173` |
| `backend` | Express API | `http://localhost:4000` |
| `mongodb` | MongoDB 7 database | Not published to the host |

MongoDB data is stored in the named volume `mongo_data`, so restarting/removing containers does not normally remove the database files. Compose uses the internal DNS name `mongodb` for the backend's database URI; inside a container, `localhost` means that same container, not another Compose service.

### Start

Create `.env` in the repository root and set a private JWT key:

```env
JWT_SECRET_KEY=replace-with-a-private-random-secret
```

Then build the images and start the services:

```powershell
docker compose up --build
```

`--build` rebuilds images from the Dockerfiles before starting. Keep the terminal open to see logs. Visit the frontend at `http://localhost:5173`, the API at `http://localhost:4000`, and Swagger UI at `http://localhost:4000/api-docs`.

Run in the background:

```powershell
docker compose up --build -d
```

### Inspect, stop, and restart

```powershell
docker compose ps
docker compose logs -f backend
docker compose logs -f mongodb
docker compose down
```

`docker compose down` stops and removes the containers and network but preserves the named MongoDB volume. **Do not add `-v` unless you intend to delete the Compose database volume and its stored data.**

### What the Dockerfiles do

Both Dockerfiles use a Node 22 Alpine base image, set `/app` as the working directory, install npm dependencies, copy the application files, and declare the container port.

- The root `Dockerfile` runs `npm start` and exposes port `4000`.
- `client/Dockerfile` runs Vite with `--host 0.0.0.0` and exposes port `5173`, making the development server reachable outside its container.
- `.dockerignore` files exclude dependency folders and local environment files from the build context.

These are development-oriented images: the API start command uses Nodemon, and the frontend container runs the Vite development server. For a production deployment, use a production API start command and build the frontend into static assets served by a production web server.

## Publish images to Docker Hub

Docker Hub stores container images in repositories. An image name has this form:

```text
DOCKERHUB_USERNAME/REPOSITORY:TAG
```

Use your own Docker Hub username in place of `YOUR_DOCKERHUB_USERNAME`. Run the following from the repository root.

### 1. Build the backend and frontend images

```powershell
docker build -t YOUR_DOCKERHUB_USERNAME/attendance-tracer-backend:1.0 .
docker build -t YOUR_DOCKERHUB_USERNAME/attendance-tracer-frontend:1.0 .\client
```

The final `.` in the first command is the backend build context. `.\client` is the frontend build context. Each context has its own Dockerfile.

### 2. Sign in

```powershell
docker login -u YOUR_DOCKERHUB_USERNAME
```

Docker prompts for credentials or a Docker Hub access token. Do not put a password/token directly into a command, source file, README, or image.

### 3. Push the tagged images

```powershell
docker push YOUR_DOCKERHUB_USERNAME/attendance-tracer-backend:1.0
docker push YOUR_DOCKERHUB_USERNAME/attendance-tracer-frontend:1.0
```

The pushed tags should now appear in your Docker Hub repositories. A versioned tag such as `1.0` makes it clear which build is deployed. When publishing a later build, use a new version tag rather than relying only on `latest`.

### 4. Use the images in Kubernetes

The current Kubernetes manifest uses the published `engneero` images:

```yaml
image: engneero/attendance-tracer-backend:1.0
```

```yaml
image: engneero/attendance-tracer-frontend:1.0
```

If you publish under another Docker Hub account, replace `engneero` in both image names with that account. Public repositories can normally be pulled by a cluster without further configuration. For private repositories, configure a Kubernetes `imagePullSecret` and reference it from the pod specification; never add Docker Hub credentials to the image or commit them to YAML.

For a local Docker Desktop Kubernetes cluster, images published to Docker Hub can be pulled by the cluster. For Minikube or kind, either push to a registry reachable from the cluster or load the built image into that cluster using `minikube image load ...` or `kind load docker-image ...`.

## Kubernetes: deploy the application

Kubernetes runs containers as pods, maintains the requested number of replicas with Deployments, exposes pods through Services, and requests persistent storage for MongoDB through a PersistentVolumeClaim (PVC).

### Kubernetes resources in this project

| Resource | Name | Purpose |
| --- | --- | --- |
| PersistentVolumeClaim | `mongo-pvc` | Requests 1 GiB of persistent storage for MongoDB data |
| Deployment | `mongodb` | Runs one MongoDB 7 pod and mounts the PVC at `/data/db` |
| Service | `mongodb` | Gives backend pods a stable in-cluster address, `mongodb:27017` |
| Deployment | `attendance-backend` | Runs two API pods on port `4000` |
| Service | `attendance-backend` | Exposes the API as a NodePort on `30081` |
| Deployment | `attendance-frontend` | Runs two Vite development-server pods on port `5173` |
| Service | `attendance-frontend` | Exposes the frontend as a NodePort on `30080` |
| Secret | `attendance-secret` | Supplies `JWT_SECRET_KEY` to the backend pods; created separately during setup |

The backend connects to MongoDB using the Kubernetes service DNS name, not a pod IP. The frontend is configured with `VITE_API_URL=http://localhost:30081/api`; this assumes the browser can reach the cluster's NodePort on the same computer. With a remote or differently networked cluster, change this URL to an address reachable from the browser and rebuild/redeploy the frontend.

### 1. Check the Kubernetes context

Start your cluster, then check which cluster `kubectl` will use:

```powershell
kubectl config current-context
kubectl cluster-info
kubectl get nodes
```

Make sure this is your intended development cluster before applying resources.

### 2. Build/push images and update image references

Follow [Publish images to Docker Hub](#publish-images-to-docker-hub), then edit the two image names in `k8s/attendance-tracer.yaml` to match the images you pushed. Confirm that the frontend's `VITE_API_URL` points to an API address reachable by the user's browser.

### 3. Create the Kubernetes JWT Secret

The manifest intentionally does not contain a JWT key. Create the secret in the same Kubernetes namespace where you will deploy the application. This PowerShell example generates a key in memory and passes it to `kubectl`:

```powershell
$jwtSecret = node -p "require('crypto').randomBytes(32).toString('hex')"
kubectl create secret generic attendance-secret --from-literal="JWT_SECRET_KEY=$jwtSecret"
Remove-Variable jwtSecret
```

Kubernetes Secrets are not automatically encrypted merely because they are called Secrets. For a real cluster, restrict who can read them and use the cluster's recommended secret-encryption or secret-manager integration.

If you already created the Secret and need to replace it, delete and recreate it when no deployment is relying on its current value, or use your cluster's approved secret rotation workflow. Do not print secret values in shared terminal recordings.

### 4. Apply the manifest

From the repository root:

```powershell
kubectl apply -f .\k8s\attendance-tracer.yaml
```

Kubernetes creates the PVC, database, backend, frontend, and their Services. Wait for rollout:

```powershell
kubectl rollout status deployment/mongodb
kubectl rollout status deployment/attendance-backend
kubectl rollout status deployment/attendance-frontend
```

### 5. Check the deployment and open the application

```powershell
kubectl get deployments
kubectl get pods
kubectl get services
kubectl get pvc
```

The manifest requests these NodePorts:

- Frontend: `http://localhost:30080`
- Backend: `http://localhost:30081`
- Swagger UI: `http://localhost:30081/api-docs`

Those `localhost` URLs work only when the Kubernetes node exposes NodePorts on your computer. Minikube can provide the correct address with:

```powershell
minikube service attendance-frontend --url
minikube service attendance-backend --url
```

Use the resulting backend URL in the frontend's `VITE_API_URL`, then rebuild/redeploy the frontend if it differs from `http://localhost:30081/api`.

### View logs and troubleshoot Kubernetes

```powershell
kubectl logs deployment/attendance-backend
kubectl logs deployment/mongodb
kubectl logs deployment/attendance-frontend
kubectl describe pod POD_NAME
kubectl get events --sort-by=.metadata.creationTimestamp
```

If image pulls fail, check the image repository/tag and cluster registry access. If the backend cannot connect to MongoDB, check that the MongoDB pod is ready, the `mongodb` Service exists, and the backend has the correct `MONGO_URL`. If the frontend loads but API calls fail, check the browser's network address and `VITE_API_URL`.

### Remove the Kubernetes deployment

```powershell
kubectl delete -f .\k8s\attendance-tracer.yaml
kubectl delete secret attendance-secret
```

Deleting the PVC may remove or release the database storage, depending on the cluster's storage class and reclaim policy. Back up data first if you need to keep it. The Secret is managed separately and is therefore deleted separately.

## Docker Compose compared with Kubernetes

| Topic | Docker Compose | Kubernetes |
| --- | --- | --- |
| Main use here | Convenient local development | Cluster-based deployment and orchestration |
| Service discovery | Compose service names such as `mongodb` | Kubernetes Service DNS such as `mongodb` |
| Process management | Starts the containers described in Compose | Deployments keep the desired pod replicas running |
| Database persistence | Named Docker volume `mongo_data` | PVC `mongo-pvc` mounted into the MongoDB pod |
| External access | Host ports `5173` and `4000` | NodePorts `30080` and `30081` |
| Configuration/secrets | Root `.env` file | Kubernetes Secret created separately |

In both setups, application code uses the database service name from inside the container/cluster network. `localhost` is appropriate for browser URLs on your computer, but generally not for one container to reach another.

## Security and production-readiness notes

This repository is suitable for a class project and local demonstration. Before using it for real users, consider:

- Do not allow public signup to self-assign the teacher role.
- Store secrets in a managed secret store or protected environment; do not commit them.
- Add MongoDB authentication, network controls, backups, and tested restore procedures.
- Use production container images: build the frontend and serve static output, and run the backend without Nodemon.
- Add Kubernetes readiness/liveness probes, resource requests/limits, and an ingress or managed load balancer for production traffic.
- Protect the API with HTTPS and review CORS, token lifetime/storage, rate limits, and input validation.
- Use multiple database replicas or a managed database if database availability is required. The current Kubernetes manifest has one MongoDB replica, so two API replicas do not make the database highly available.
- Pin dependencies and image tags to reviewed versions, scan images, and avoid using floating `latest` tags for deployments.

## Troubleshooting

| Symptom | Checks |
| --- | --- |
| API exits before listening | Confirm MongoDB is running and `MONGO_URL` is correct. Check API logs and the connection URI. |
| `JWT token required` or `401` on a protected route | Sign in, copy the returned token, send `Authorization: Bearer <token>`, and check the account role. |
| Browser cannot reach the API | Check the API is running, `VITE_API_URL` is correct, and the URL is reachable from the browser rather than only from inside a container. |
| Compose backend cannot connect to MongoDB | Confirm the `mongodb` service is healthy and the backend URI uses `mongodb://mongodb:27017/attendance-tracer`. |
| Kubernetes pod is `ImagePullBackOff` | Check the image name/tag, registry visibility, and any required image-pull secret. |
| Kubernetes backend cannot find its JWT key | Confirm the `attendance-secret` exists in the same namespace and contains the `JWT_SECRET_KEY` key. |
| MongoDB data seems missing after a reset | Check whether the named volume/PVC was removed. `docker compose down -v` removes the Compose volume. |

## Testing and development commands

The root `package.json` currently defines `npm start` but does not define an automated test script. Useful checks include:

```powershell
# Backend JavaScript syntax check
node --check .\src\index.js

# Build the React client
Set-Location .\client
npm run build
```

Return to the repository root before running Docker or Kubernetes commands:

```powershell
Set-Location ..
```

## Short project explanation for a presentation

You can use or adapt this summary:

> Attendance Tracer is a small full-stack attendance system. The React client sends JSON requests to an Express API, and MongoDB stores users, classes, enrollments, and attendance records. The API is organized into routes, middleware, controllers, services, repositories, and Mongoose models. JWT middleware identifies the current user, role middleware restricts teacher/student operations, and services enforce rules such as enrollment and preventing duplicate attendance for the same student, class, and day. Docker Compose runs the frontend, API, and MongoDB together for local development. Docker Hub stores the built images, and Kubernetes Deployments, Services, and a PersistentVolumeClaim run and connect the containers in a cluster.

## Discussion questions and suggested answers

### Why use JWTs?

The API can verify a signed token on each request instead of storing a server-side login session. The token carries the user's identity and role. A production system should also define expiration/refresh behavior and protect token storage.

### Why split the backend into layers?

Routes and controllers handle HTTP concerns, services own business rules, repositories own database access, and models define persisted data. This separation makes the responsibilities easier to understand and change.

### How is duplicate daily attendance prevented?

The service checks for an existing record, and MongoDB also has a unique index over student, class, and date. The index protects the invariant even if two requests arrive close together.

### Why does the backend use `mongodb` rather than `localhost` in Compose/Kubernetes?

Each container/pod has its own network namespace. The service name is resolved through the container or cluster network; `localhost` would point back to the API container/pod itself.

### What does a Kubernetes Deployment do?

It declares the desired number of pod replicas and recreates pods when they stop or are replaced. A Service gives those pods a stable network address.

### What does the PVC do?

It requests persistent storage for MongoDB. Database files are mounted at `/data/db`, so they can outlive an individual MongoDB pod, subject to the cluster's storage configuration and reclaim policy.

### What would you improve next?

Restrict teacher-role assignment, add automated API tests, add request validation to all write endpoints, configure production-grade frontend/backend images, add health probes and resource limits, secure MongoDB, and create database backup/restore procedures.

## Known limitations

- The Kubernetes manifest is a teaching/demo deployment, not a complete production setup.
- MongoDB runs as one pod; its PVC helps retain data but does not provide database replication or automatic backups.
- The frontend image runs Vite's development server.
- Signup currently allows the requested role to be supplied by the caller.
- There is no automated test script configured in the root package manifest.
- Attendance dates are computed by the API using the server's local date/time settings; deployments should standardize and document the intended timezone.
