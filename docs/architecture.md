Let's define TripMate as an actual software product, not just a collection of AWS services.

My recommendation is a **TypeScript + Python architecture**: TypeScript handles the user experience and interactive 3D; Python handles AI orchestration, travel intelligence and data processing. AWS handles deployment and infrastructure.

# 1. Core technology stack

**Frontend** (Primary)

# Next.js + TypeScript

React, Tailwind CSS, shadcn/ui, Framer Motion.

Responsive interface, trip dashboard, AI chat, booking interface.

---

**3D and geospatial frontend**

# CesiumJS + Three.js

React Three Fiber, MapLibre GL JS where appropriate.

3D globe, destination environments, camera controls, map overlays and interactive routes.

---

**Backend**

# Python + FastAPI

Pydantic, Boto3, HTTPX.

REST APIs, business logic, external API integrations and AI tool execution.

---

**Agentic AI**

# Amazon Bedrock

Bedrock foundation models, tool calling, structured outputs and custom Python orchestration.

Planning, reasoning, recommendations and multi-step task execution.

---

**Database and storage**

# DynamoDB + S3

Trip records, user preferences, itineraries, destination metadata and 3D assets.

---

**Cloud infrastructure**

# AWS

Amplify, Lambda, API Gateway, Cognito, CloudFront, Step Functions and CloudWatch.

# 2. Programming languages

| Language   | Responsibility                            |
| ---------- | ----------------------------------------- |
| TypeScript | Frontend, 3D interaction, API clients     |
| Python     | Backend, AI agents, data processing       |
| SQL        | Optional analytics and relational queries |
| GLSL       | Optional custom 3D shaders                |

You don't need Java, C++ or multiple backend languages for this MVP.

# 3. External APIs and integrations

This is important: AWS provides infrastructure, but TripMate needs external data providers to make travel decisions.

| Requirement             | API / Service                   | Purpose                             |
| ----------------------- | ------------------------------- | ----------------------------------- |
| Places and attractions  | Amazon Location Service         | Search places and coordinates       |
| Maps and routes         | Amazon Location Routes          | Distance, route and navigation data |
| Flights                 | Amadeus Self-Service API        | Flight search                       |
| Hotels                  | Amadeus APIs or booking partner | Accommodation search                |
| Weather                 | Open-Meteo API                  | Destination forecasts               |
| Destination information | Wikipedia REST API              | Background information              |
| Geographic data         | OpenStreetMap / Overpass API    | Roads, buildings and POIs           |
| Images                  | Wikimedia Commons API           | Destination photographs             |
| 3D rendering            | CesiumJS / Three.js             | Interactive destination views       |

Useful developer resources:

- Amadeus Developer Portal
- Open-Meteo API
- Overpass API
- MediaWiki API
- CesiumJS API

**Booking distinction:** Searching for flights and hotels is not the same as booking them. Actual reservations require a provider that supports booking, payment and confirmation, or a redirect to its booking platform. Amadeus API access and booking capabilities depend on the product and environment.

# 4. How the application should communicate

I'd use a modular architecture with these backend modules:

**Next.js application**

Chat · Dashboard · Itinerary · 3D Explorer

**FastAPI backend**

REST API · Authentication · Request validation

**Data and external integrations**

DynamoDB · S3 · Bedrock · Location · External APIs

## Agent design

Don't build one giant agent with unrestricted access to everything.

Start with one orchestrator agent and specialized tools:

| Tool                  | Responsibility                    |
| --------------------- | --------------------------------- |
| `search_destinations` | Find destinations                 |
| `get_weather`         | Retrieve weather                  |
| `search_flights`      | Compare flight options            |
| `search_hotels`       | Find accommodation                |
| `calculate_route`     | Calculate travel routes           |
| `create_itinerary`    | Build daily schedules             |
| `get_3d_destination`  | Retrieve a destination's 3D scene |
| `initiate_booking`    | Start a booking workflow          |

The agent decides which tools to call, but your backend validates every action. Booking and payment require explicit user confirmation.

# 5. Backend API endpoints

These are the endpoints I'd expose to the frontend:

| Method | Endpoint                    | Function                   |
| ------ | --------------------------- | -------------------------- |
| POST   | `/api/chat`                 | Talk to TripMate           |
| POST   | `/api/trips`                | Create a trip              |
| GET    | `/api/trips/{id}`           | Retrieve a trip            |
| POST   | `/api/itinerary/generate`   | Generate itinerary         |
| GET    | `/api/destinations/search`  | Search destinations        |
| GET    | `/api/destinations/{id}/3d` | Retrieve 3D asset metadata |
| GET    | `/api/flights/search`       | Search flights             |
| GET    | `/api/hotels/search`        | Search hotels              |
| POST   | `/api/bookings`             | Initiate booking           |
| GET    | `/api/bookings/{id}`        | Retrieve booking status    |

For long-running 3D generation, return a job ID and let the frontend poll for completion or use WebSocket/SSE updates.

# 6. 3D destination implementation

This deserves its own pipeline because it's one of TripMate's differentiating features.

I would implement it in two stages.

(Stage 1 — MVP)

**Geospatial 3D visualization**

- CesiumJS for terrain and geographical visualization.
- OpenStreetMap for geographical features.
- Amazon Location for routes and place information.
- Three.js for custom interactive objects.

---

(Stage 2 — Advanced)

**Photorealistic destination reconstruction**

- Multiple photographs or videos of destinations.
- Gaussian Splatting / photogrammetry.
- TRELLIS.2 for individual 3D assets.
- S3 for storing reconstructed scenes.
- Three.js-based rendering for interactive exploration.

One constraint: a generated scene is not automatically an accurate representation of the actual beach. Use real geographic data and clearly distinguish reconstructed, illustrative and verified content.

# 7. Recommended GitHub repository structure

I'd keep the application modular from day one.

```
tripmate/
│
├── frontend/
│   ├── app/
│   │   ├── dashboard/
│   │   ├── planner/
│   │   ├── itinerary/
│   │   ├── destinations/
│   │   └── explorer-3d/
│   ├── components/
│   ├── services/
│   └── types/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── agents/
│   │   ├── services/
│   │   │   ├── travel/
│   │   │   ├── geo/
│   │   │   ├── booking/
│   │   │   └── visualization/
│   │   ├── integrations/
│   │   ├── database/
│   │   └── main.py
│   └── requirements.txt
│
├── infrastructure/
│   ├── cdk/
│   └── stacks/
│
├── assets/
│   └── destinations/
│
├── docs/
└── README.md
```

# 8. Actual MVP implementation order

Don't build everything simultaneously. I'd prioritize it like this:

| Priority | Feature                       | Technology            |
| -------- | ----------------------------- | --------------------- |
| P0       | Trip planning UI              | Next.js               |
| P0       | AI travel assistant           | Bedrock + Python      |
| P0       | Itinerary generation          | Bedrock + DynamoDB    |
| P0       | Destination maps              | Amazon Location       |
| P1       | 3D destination explorer       | CesiumJS + Three.js   |
| P1       | Weather and attraction search | External APIs         |
| P1       | Flight and hotel search       | Amadeus               |
| P2       | Booking integrations          | Booking provider APIs |
| P2       | AI-generated 3D scenes        | GPU infrastructure    |

**My strongest recommendation:** Ship a working travel agent with a 3D destination explorer before attempting autonomous booking and real-time 3D generation. That gives you a demonstrable product without an unnecessarily complex backend.

---

## One architectural decision before we start coding

I'd like to settle how you want the backend deployed, because it changes the project structure and AWS infrastructure.

**1. Backend deployment**

FastAPI on AWS Lambda — serverless, lower operational overhead

FastAPI on Amazon ECS Fargate — containerized, more control

---

**2. Agent architecture**

Custom Python agent + Bedrock tool calling

Amazon Bedrock Agents

---

**3. Database**

DynamoDB — AWS-native NoSQL

PostgreSQL + PostGIS on RDS — relational and geospatial

[Finalize TripMate architecture]

![alt text](mermaid-diagram.png)

# **TripMate — System Architecture Design**



Recommended MVP architecture

AWS-first



I recommend a **serverless, modular architecture** for TripMate. It keeps infrastructure manageable during the Winter Hackathon, while allowing you to add more AI agents, booking integrations and GPU-based 3D reconstruction later.

The core architecture has six layers:

1. User interface
2. API and authentication
3. Agentic AI orchestration
4. Travel and geospatial intelligence
5. Data and asset storage
6. 3D visualization and deployment

## **1. High-level architecture**

\#chatgpt-mermaid-\_r_tc\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_tc\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_tc\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_tc\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_tc\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_tc\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_tc\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_tc\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_tc\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_tc\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_tc\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_tc\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_tc\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_tc\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_tc\_ p{margin:0;}#chatgpt-mermaid-\_r_tc\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_tc\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_tc\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_tc\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_tc\_ .label text,#chatgpt-mermaid-\_r_tc\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_tc\_ .node rect,#chatgpt-mermaid-\_r_tc\_ .node circle,#chatgpt-mermaid-\_r_tc\_ .node ellipse,#chatgpt-mermaid-\_r_tc\_ .node polygon,#chatgpt-mermaid-\_r_tc\_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_tc\_ .rough-node .label text,#chatgpt-mermaid-\_r_tc\_ .node .label text,#chatgpt-mermaid-\_r_tc\_ .image-shape .label,#chatgpt-mermaid-\_r_tc\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_tc\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_tc\_ .rough-node .label,#chatgpt-mermaid-\_r_tc\_ .node .label,#chatgpt-mermaid-\_r_tc\_ .image-shape .label,#chatgpt-mermaid-\_r_tc\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_tc\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_tc\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_tc\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_tc\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_tc\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_tc\_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_tc\_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_tc\_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_tc\_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-\_r_tc\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_tc\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_tc\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_tc\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_tc\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_tc\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_tc\_ .icon-shape,#chatgpt-mermaid-\_r_tc\_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_tc\_ .icon-shape p,#chatgpt-mermaid-\_r_tc\_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-\_r_tc\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_tc\_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_tc\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_tc\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_tc\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_tc\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_tc\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_tc\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_tc\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_tc\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_tc\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_tc\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_tc\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_tc\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_tc\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_tc\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_tc\_ .node rect,#chatgpt-mermaid-\_r_tc\_ .node circle,#chatgpt-mermaid-\_r_tc\_ .node ellipse,#chatgpt-mermaid-\_r_tc\_ .node polygon,#chatgpt-mermaid-\_r_tc\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_tc\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_tc\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_tc\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_tc\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_tc\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}6. 3D Asset Pipeline5. Data Layer4. Intelligence and Integration Layer3. Agentic AI Layer2. AWS Application Layer1. Frontend LayerAWS Step FunctionsOptional GPU ReconstructionWorkerGLB / GLTF / 3D Tiles / SplatsAmazon DynamoDBAmazon S3AWS Secrets ManagerTravel Search ServiceGeospatial ServiceBooking Service3D Scene ServiceExternal Travel APIsAmazon Location ServiceTripMate Agent OrchestratorAmazon BedrockBackend Tool DispatcherAmazon CognitoAmplify / CloudFrontAPI GatewayPython FastAPI / LambdaNext.js + TypeScriptAI Chat InterfaceInteractive Map3D Destination ExplorerUser / Traveller

The architecture has one important principle: **the AI agent makes decisions, but deterministic backend services execute operations.** The model should never directly control payments, reservations or database writes.

## **2. Technology and service mapping**

| Layer                 | Technology               | AWS service          |
| --------------------- | ------------------------ | -------------------- |
| Frontend              | Next.js, TypeScript      | Amplify              |
| UI components         | Tailwind, shadcn/ui      | —                    |
| 3D rendering          | CesiumJS, Three.js       | —                    |
| API                   | FastAPI, Pydantic        | API Gateway + Lambda |
| Authentication        | JWT                      | Cognito              |
| Agent orchestration   | Python                   | Lambda + Bedrock     |
| LLM inference         | Foundation models        | Amazon Bedrock       |
| Workflow execution    | Python / state machines  | Step Functions       |
| Database              | DynamoDB                 | DynamoDB             |
| File storage          | GLB, images, videos      | S3                   |
| Asset delivery        | CDN                      | CloudFront           |
| Location intelligence | Maps, places, routes     | Amazon Location      |
| Secrets               | External API credentials | Secrets Manager      |
| Monitoring            | Logs and metrics         | CloudWatch           |

AWS Bedrock's Converse API supports multi-turn conversations and application-managed tool calling. Amazon Location provides maps, place search and routing.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.aws.amazon.com\&sz=32)

Amazon Bedrock+2



## **3. How each module works**

### **A. Frontend layer**

**Next.js + TypeScript**

The frontend should contain five main interfaces:

[Triply - AI Travel Planner Chat Overview page UI by Juyed Ahmed on Dribbble](https://images.openai.com/static-rsc-4/tS_nLoxe2OUx1ip9eq0FzuD6xKo9szyvytauMnxB103f2IZdvCzkB7uWK0i01fQIARiHaEktiYlw2VusPe2Q7l_AI6BoBBITNJgAyS9jZYBRzAuK-ZH48RVdyyAwWjFnelrvk7HZmeXFsxf21UrwXeZBAx22TnJkFQyJtlQ2vLU?purpose=inline)

**AI travel planner**

Chat with TripMate and create trips.

[zentio - Travel Itinerary Planner & Trip Organizer | Free Trip Planning App](https://images.openai.com/static-rsc-4/ETbVoZ0_yVPRwnUUs0frcsQcLKUuen7ihWNl386p3nYggpJiHQyy4rVEwQLOrymyvXShmTJ9N6HHhfdrm198ORQ9YeuCNiMGdiALPbfABKaauiYZ1TAsPzOmnxpb6gnAphWqULFoBbI1JLton_QqHJIWEzYKK1tZece1i_uuHe8?purpose=inline)

**Itinerary dashboard**

Daily schedule and trip management.

[Bản đồ 3D du lịch Côn Đảo](https://images.openai.com/static-rsc-4/UzdIMRvXmvJ-snG6nwWzwefeQFbdRM3eVKKn7U6DLgmeInpH81Gs7Ydzb7BXx55m04DlWGrfFLMEeYC-YppPJDAo-NGCYFsVreEnPBCEErZLQfoSvCVx6B5XLUHtk4E7vcrYBTrd3_na49RHrRMYGeuefUbMNVDCn881NCAxX5I?purpose=inline)

**3D destination explorer**

Explore places before travelling.

[Flight Ticket Booking Dashboard by Oripio on Dribbble](https://images.openai.com/static-rsc-4/-LVJ1Wsaqu3_M1-394GX402bG6p2cMxxwS7OA2akW4QiDcR8fGZCsbNs13jzliToSBYbbG3h_pbC12CnGfXwOJuVa8JxfcIGfz4rXUXn9ZITnf0xRj9B_gyvGhIpfMdJ2DQCvjVa1LpBxMPNje72kgyiV38MwiNNUmpWXn3hkPI?purpose=inline)

**Booking dashboard**

Compare options and manage reservations.

Frontend responsibilities:

- Display chat and stream or display agent responses.
- Show the itinerary and map together.
- Load 3D scenes from S3 through CloudFront.
- Allow users to select destinations and viewpoints.
- Handle user approval before booking.

### **B. Backend and API layer**

**Python + FastAPI + AWS Lambda**

Use FastAPI to define your application endpoints, with Mangum to adapt it to Lambda.

The backend is the control centre. It handles authentication, validates inputs, invokes the agent, executes tools and saves results.

Keep these modules independent:

```
backend/
├── app/
│   ├── main.py
│   ├── api/
│   │   ├── chat.py
│   │   ├── trips.py
│   │   ├── destinations.py
│   │   └── bookings.py
│   ├── agents/
│   │   ├── orchestrator.py
│   │   ├── prompts.py
│   │   └── tools.py
│   ├── services/
│   │   ├── travel_service.py
│   │   ├── geo_service.py
│   │   ├── scene_service.py
│   │   └── booking_service.py
│   ├── integrations/
│   │   ├── bedrock.py
│   │   ├── amadeus.py
│   │   └── location.py
│   └── database/
│       ├── dynamodb.py
│       └── repositories.py
└── requirements.txt
```

### **C. Agentic AI layer**

**Amazon Bedrock + custom Python orchestrator**

I recommend beginning with one orchestrator agent, rather than deploying six independent agents.

Its job is to understand the user's request, decide which tools are needed, collect results and return a structured response.

For example:

User: "Plan a three-day beach trip with my friends."

The agent can request:

```
1. search_destinations()
2. get_weather()
3. search_attractions()
4. calculate_route()
5. create_itinerary()
6. get_3d_destination()
```

Your Python backend executes the requested tools and returns their outputs to the model. Bedrock supports this application-managed tool-use pattern.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.aws.amazon.com\&sz=32)

Amazon Bedrock+1



**Important control boundary:**

- AI can suggest and prepare a booking.
- Backend checks prices, availability and booking rules.
- User explicitly approves the reservation.
- Booking service submits the transaction and records confirmation.

This prevents an LLM from making irreversible decisions just because it generated a confident sentence.

## **4. Database and storage design**

Use DynamoDB for application records and S3 for large media files.

I'd start with three logical DynamoDB tables:

| Table               | Stored information                                       |
| ------------------- | -------------------------------------------------------- |
| `Trips`             | User ID, destinations, dates, itinerary and preferences  |
| `Bookings`          | Provider, booking reference, status and trip ID          |
| `DestinationAssets` | Destination ID, coordinates, scene URL and asset version |

Cognito manages user identities, so don't duplicate passwords or authentication credentials in DynamoDB.

Example trip record:

```
{
  "trip_id": "trip_001",
  "user_id": "user_123",
  "title": "Kerala Beach Trip",
  "destinations": [
    {
      "name": "Arical Beach",
      "coordinates": {
        "lat": 9.0,
        "lon": 76.5
      }
    }
  ],
  "start_date": "2027-01-10",
  "end_date": "2027-01-13",
  "itinerary": [],
  "status": "planned"
}
```

*The coordinates above are illustrative, not verified coordinates for the beach.*

S3 asset organization:

```
tripmate-assets/
│
├── destinations/
│   ├── arical-beach/
│   │   ├── manifest.json
│   │   ├── preview.jpg
│   │   ├── terrain/
│   │   ├── models/
│   │   └── textures/
│   │
│   └── varkala/
│
├── user-uploads/
└── trip-documents/
```

CloudFront distributes these assets without sending large 3D files through your backend.

## **5. 3D visualization pipeline**

This is an important independent subsystem.

\#chatgpt-mermaid-\_r_108\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_108\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_108\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_108\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_108\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_108\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_108\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_108\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_108\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_108\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_108\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_108\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_108\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_108\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_108\_ p{margin:0;}#chatgpt-mermaid-\_r_108\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_108\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_108\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_108\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_108\_ .label text,#chatgpt-mermaid-\_r_108\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_108\_ .node rect,#chatgpt-mermaid-\_r_108\_ .node circle,#chatgpt-mermaid-\_r_108\_ .node ellipse,#chatgpt-mermaid-\_r_108\_ .node polygon,#chatgpt-mermaid-\_r_108\_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_108\_ .rough-node .label text,#chatgpt-mermaid-\_r_108\_ .node .label text,#chatgpt-mermaid-\_r_108\_ .image-shape .label,#chatgpt-mermaid-\_r_108\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_108\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_108\_ .rough-node .label,#chatgpt-mermaid-\_r_108\_ .node .label,#chatgpt-mermaid-\_r_108\_ .image-shape .label,#chatgpt-mermaid-\_r_108\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_108\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_108\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_108\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_108\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_108\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_108\_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_108\_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_108\_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_108\_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-\_r_108\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_108\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_108\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_108\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_108\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_108\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_108\_ .icon-shape,#chatgpt-mermaid-\_r_108\_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_108\_ .icon-shape p,#chatgpt-mermaid-\_r_108\_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-\_r_108\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_108\_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_108\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_108\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_108\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_108\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_108\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_108\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_108\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_108\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_108\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_108\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_108\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_108\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_108\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_108\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_108\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_108\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_108\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_108\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_108\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_108\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_108\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_108\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_108\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_108\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_108\_ .node rect,#chatgpt-mermaid-\_r_108\_ .node circle,#chatgpt-mermaid-\_r_108\_ .node ellipse,#chatgpt-mermaid-\_r_108\_ .node polygon,#chatgpt-mermaid-\_r_108\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_108\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_108\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_108\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_108\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_108\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}User selects a destinationScene ServiceScene already available?Retrieve scene manifest fromDynamoDBCreate reconstruction jobStep FunctionsImage / video preprocessingOptional GPU reconstructionworkerGenerate and optimize 3DassetsUpload assets to S3Save asset metadata inDynamoDBReturn scene manifestCloudFront delivers sceneassetsCesiumJS / Three.js rendererInteractive destinationexplorerYesNo

**For your first MVP, skip the GPU reconstruction worker.** Prepare a handful of destination scenes, store them in S3, and build the rendering and retrieval pipeline first.

When you add live reconstruction, Step Functions can coordinate the asynchronous processing stages and error handling.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.aws.amazon.com\&sz=32)

AWS Step Functions+1



One distinction worth preserving:

| Technology         | What it contributes                  |
| ------------------ | ------------------------------------ |
| Amazon Location    | Maps, places and routes              |
| CesiumJS           | Geographic 3D visualization          |
| Three.js           | Custom 3D object and scene rendering |
| Gaussian Splatting | Photorealistic scene reconstruction  |
| TRELLIS.2          | Generative 3D object creation        |

Amazon Location does not itself generate a photorealistic 3D beach. Those assets need a separate source or reconstruction pipeline.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.aws.amazon.com\&sz=32)

AWS Documentation+1



## **6. End-to-end request flow**

Let's take an actual user journey.

**Scenario:** Three friends want to plan a beach trip.

S3 / CloudFrontDynamoDBTravel APIsLocation ServiceBedrock AgentFastAPI BackendNext.js FrontendS3 / CloudFrontDynamoDBTravel APIsLocation ServiceBedrock AgentFastAPI BackendNext.js Frontend#chatgpt-mermaid-\_r_11t\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_11t\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_11t\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_11t\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_11t\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_11t\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_11t\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_11t\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_11t\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_11t\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_11t\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_11t\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_11t\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_11t\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_11t\_ p{margin:0;}#chatgpt-mermaid-\_r_11t\_ .actor{stroke:rgb(31, 78, 148);fill:rgb(9, 23, 44);stroke-width:1;}#chatgpt-mermaid-\_r_11t\_ rect.actor.outer-path[data-look="neo"]{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_11t\_ rect.note[data-look="neo"]{stroke:rgb(58, 132, 63);fill:rgb(48, 48, 48);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_11t\_ text.actor>tspan{fill:rgb(237, 237, 237);stroke:none;}#chatgpt-mermaid-\_r_11t\_ .actor-line{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_11t\_ .innerArc{stroke-width:1.5;stroke-dasharray:none;}#chatgpt-mermaid-\_r_11t\_ .messageLine0{stroke-width:1.5;stroke-dasharray:none;stroke:rgb(154, 154, 154);}#chatgpt-mermaid-\_r_11t\_ .messageLine1{stroke-width:1.5;stroke-dasharray:2,2;stroke:rgb(154, 154, 154);}#chatgpt-mermaid-\_r_11t\_ [id$="-arrowhead"] path{fill:rgb(154, 154, 154);stroke:rgb(154, 154, 154);}#chatgpt-mermaid-\_r_11t\_ .sequenceNumber{fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_11t\_ [id$="-sequencenumber"]{fill:rgb(154, 154, 154);}#chatgpt-mermaid-\_r_11t\_ [id$="-crosshead"] path{fill:rgb(154, 154, 154);stroke:rgb(154, 154, 154);}#chatgpt-mermaid-\_r_11t\_ .messageText{fill:rgb(237, 237, 237);stroke:none;}#chatgpt-mermaid-\_r_11t\_ .labelBox{stroke:rgba(255, 255, 255, 0.15);fill:rgb(0, 0, 0);filter:none;}#chatgpt-mermaid-\_r_11t\_ .labelText,#chatgpt-mermaid-\_r_11t\_ .labelText>tspan{fill:rgb(237, 237, 237);stroke:none;}#chatgpt-mermaid-\_r_11t\_ .loopText,#chatgpt-mermaid-\_r_11t\_ .loopText>tspan{fill:rgb(237, 237, 237);stroke:none;}#chatgpt-mermaid-\_r_11t\_ .sectionTitle,#chatgpt-mermaid-\_r_11t\_ .sectionTitle>tspan{fill:rgb(237, 237, 237);stroke:none;}#chatgpt-mermaid-\_r_11t\_ .loopLine{stroke-width:2px;stroke-dasharray:2,2;stroke:rgba(255, 255, 255, 0.15);fill:rgba(255, 255, 255, 0.15);}#chatgpt-mermaid-\_r_11t\_ .note{stroke:rgb(58, 132, 63);fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_11t\_ .noteText,#chatgpt-mermaid-\_r_11t\_ .noteText>tspan{fill:rgb(237, 237, 237);stroke:none;font-weight:normal;}#chatgpt-mermaid-\_r_11t\_ .activation0{fill:rgb(48, 48, 48);stroke:hsl(0, 0%, 8.8235294118%);}#chatgpt-mermaid-\_r_11t\_ .activation1{fill:rgb(48, 48, 48);stroke:hsl(0, 0%, 8.8235294118%);}#chatgpt-mermaid-\_r_11t\_ .activation2{fill:rgb(48, 48, 48);stroke:hsl(0, 0%, 8.8235294118%);}#chatgpt-mermaid-\_r_11t\_ .actorPopupMenu{position:absolute;}#chatgpt-mermaid-\_r_11t\_ .actorPopupMenuPanel{position:absolute;fill:rgb(9, 23, 44);box-shadow:0px 8px 16px 0px rgba(0,0,0,0.2);filter:drop-shadow(3px 5px 2px rgb(0 0 0 / 0.4));}#chatgpt-mermaid-\_r_11t\_ .actor-man circle,#chatgpt-mermaid-\_r_11t\_ line{fill:rgb(9, 23, 44);stroke-width:2px;}#chatgpt-mermaid-\_r_11t\_ g rect.rect{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_11t\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_11t\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_11t\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_11t\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_11t\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_11t\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_11t\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_11t\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}UserPlan a 3-day beach tripPOST /api/chatUser request + trip contextSearch destinations and routesPlaces and route dataSearch weather and activitiesTravel informationSave itineraryStructured itineraryReturn itineraryDisplay trip planExplore beach in 3DGET /api/destinations/{id}/3dRetrieve scene metadataAsset manifestReturn manifestLoad 3D assetsGLB / GLTF / scene assetsInteractive 3D experienceSelect booking optionRequest bookingAsk for confirmationConfirmRecord booking statusUser

## **7. Deployment architecture on AWS**

Use AWS CDK with TypeScript to provision the infrastructure.

| AWS resource    | Deployment responsibility |
| --------------- | ------------------------- |
| Amplify Hosting | Next.js application       |
| Cognito         | User authentication       |
| API Gateway     | Public backend APIs       |
| Lambda          | FastAPI application       |
| Bedrock         | Agent inference           |
| DynamoDB        | Application records       |
| S3              | Destination assets        |
| CloudFront      | 3D asset delivery         |
| Step Functions  | Long-running workflows    |
| Secrets Manager | API credentials           |
| CloudWatch      | Logging and monitoring    |

For Python Lambda, use Mangum as the ASGI adapter for FastAPI. For workloads that need persistent processes, heavier dependencies or longer-running execution, move those components to ECS Fargate rather than forcing everything into Lambda.

## **8. Security and booking controls**

A few rules should be built into the architecture from day one:

- Never expose AWS credentials or third-party API keys in the frontend.
- Use Cognito JWT authentication and IAM execution roles.
- Keep S3 assets private and deliver them through controlled CloudFront access.
- Validate every tool call on the backend.
- Require explicit confirmation before booking or payment.
- Don't store raw card details; use the booking provider's secure payment flow.
- Use idempotency keys to prevent duplicate booking submissions.

## **9. Final MVP scope**

## **TripMate development roadmap**

1. **Core travel assistant**

   Build first

   Next.js, FastAPI, Bedrock, Cognito and DynamoDB. Plan trips through conversational AI.
2. **Travel intelligence**

   Build second

   Amazon Location, weather API, attraction discovery and itinerary management.
3. **Immersive destination explorer**

   Differentiator

   CesiumJS, Three.js, prepared 3D assets and S3/CloudFront.
4. **Booking integration**

   Connect flight and hotel providers, compare options, and implement a user-approved booking workflow.
5. **Advanced AI reconstruction**

   Add GPU-powered scene reconstruction using a model such as TRELLIS.2 or a Gaussian Splatting pipeline.

## **My final architectural decisions**

| Decision               | Selection                     |
| ---------------------- | ----------------------------- |
| Architecture           | Modular serverless            |
| Frontend               | Next.js + TypeScript          |
| Backend                | Python FastAPI + Lambda       |
| Agent                  | Custom orchestrator + Bedrock |
| Database               | DynamoDB                      |
| Geospatial             | Amazon Location               |
| 3D                     | CesiumJS + Three.js           |
| Asset storage          | S3 + CloudFront               |
| Long-running workflows | Step Functions                |
| Infrastructure as code | AWS CDK                       |

**One thing I'd avoid:** Microservices for the sake of microservices. Keep the backend as a modular application initially. Separate the GPU reconstruction worker and other resource-intensive workloads when they're actually needed.

This design gives you a working hackathon MVP while leaving a clean path toward a production travel platform.

![alt text](<mermaid-diagram (2).png>)

![alt text](<mermaid-diagram (1).png>)