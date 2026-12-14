const paginationParameters = [
  {
    name: "page",
    in: "query",
    description: "Page number (defaults to 1).",
    schema: { type: "integer", minimum: 1, default: 1 },
  },
  {
    name: "limit",
    in: "query",
    description: "Number of results per page (defaults to 10).",
    schema: { type: "integer", minimum: 1, default: 10 },
  },
];

const jsonResponse = (description, schema = { $ref: "#/components/schemas/ApiResponse" }) => ({
  description,
  content: {
    "application/json": {
      schema,
    },
  },
});

const swaggerDocument = {
  openapi: "3.0.3",
  info: {
    title: "Attendance Tracer API",
    version: "1.0.0",
    description:
      "REST API for user authentication, class management, student enrollment, and attendance tracking.",
  },
  servers: [{ url: "http://localhost:4000", description: "Local API server" }],
  tags: [
    { name: "Authentication", description: "Signup and login" },
    { name: "Classes", description: "Teacher class management" },
    { name: "Students", description: "Student class enrollment and attendance history" },
    { name: "Attendance", description: "Teacher attendance operations" },
  ],
  paths: {
    "/api/auth/signup": {
      post: {
        tags: ["Authentication"],
        summary: "Create a user account",
        operationId: "signup",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SignupRequest" },
            },
          },
        },
        responses: {
          201: jsonResponse("Account created; the response includes a JWT.", {
            $ref: "#/components/schemas/AuthenticatedUserResponse",
          }),
          400: jsonResponse("Request validation failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Authentication"],
        summary: "Authenticate a user",
        operationId: "login",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginRequest" },
            },
          },
        },
        responses: {
          200: jsonResponse("Login succeeded; the response includes a JWT.", {
            $ref: "#/components/schemas/AuthenticatedUserResponse",
          }),
          400: jsonResponse("Request validation failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          401: jsonResponse("Username or password is invalid.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/classes": {
      get: {
        tags: ["Classes"],
        summary: "List the authenticated teacher's classes",
        operationId: "getClasses",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the TEACHER role.",
        parameters: paginationParameters,
        responses: {
          200: jsonResponse("Classes for the authenticated teacher.", {
            $ref: "#/components/schemas/ClassListResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/classes/create": {
      post: {
        tags: ["Classes"],
        summary: "Create a class",
        operationId: "createClass",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the TEACHER role.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateClassRequest" },
            },
          },
        },
        responses: {
          201: jsonResponse("Class created.", {
            $ref: "#/components/schemas/ClassResponse",
          }),
          400: jsonResponse("Class validation failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/classes/{code}": {
      get: {
        tags: ["Classes"],
        summary: "Get a class by code",
        operationId: "getClassByCode",
        security: [{ bearerAuth: [] }],
        description:
          "Requires a valid JWT. The lookup is scoped to the authenticated user's ID and is intended for the teacher who owns the class.",
        parameters: [
          {
            name: "code",
            in: "path",
            required: true,
            description: "Class code.",
            schema: { type: "string", example: "BACKEND101" },
          },
        ],
        responses: {
          200: jsonResponse("Class details.", {
            $ref: "#/components/schemas/ClassResponse",
          }),
          401: jsonResponse("Authentication failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          404: jsonResponse("Class not found for the authenticated teacher.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/classes/edit/{code}": {
      patch: {
        tags: ["Classes"],
        summary: "Update a class",
        operationId: "editClass",
        security: [{ bearerAuth: [] }],
        description:
          "Requires a valid JWT and the TEACHER role. Only className, description, code, schedule, and status are updated.",
        parameters: [
          {
            name: "code",
            in: "path",
            required: true,
            description: "Current class code.",
            schema: { type: "string", example: "BACKEND101" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateClassRequest" },
            },
          },
        },
        responses: {
          200: jsonResponse("Class updated.", {
            $ref: "#/components/schemas/ClassResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          404: jsonResponse("Class not found for the authenticated teacher.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/classes/delete/{code}": {
      delete: {
        tags: ["Classes"],
        summary: "Delete a class",
        operationId: "deleteClass",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the TEACHER role.",
        parameters: [
          {
            name: "code",
            in: "path",
            required: true,
            description: "Class code.",
            schema: { type: "string", example: "BACKEND101" },
          },
        ],
        responses: {
          200: jsonResponse("Class deleted; data is null."),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          404: jsonResponse("Class not found for the authenticated teacher.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/students/classes": {
      get: {
        tags: ["Students"],
        summary: "List active classes available for enrollment",
        operationId: "getAvailableClasses",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the STUDENT role.",
        parameters: paginationParameters,
        responses: {
          200: jsonResponse("Available classes.", {
            $ref: "#/components/schemas/ClassListResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/students": {
      get: {
        tags: ["Students"],
        summary: "List the authenticated student's enrollments",
        operationId: "getMyEnrollments",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the STUDENT role.",
        parameters: paginationParameters,
        responses: {
          200: jsonResponse("Student enrollments.", {
            $ref: "#/components/schemas/EnrollmentListResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/students/my_history": {
      get: {
        tags: ["Students"],
        summary: "Get the authenticated student's attendance history",
        operationId: "getAttendanceHistory",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the STUDENT role.",
        parameters: paginationParameters,
        responses: {
          200: jsonResponse("Attendance history.", {
            $ref: "#/components/schemas/AttendanceHistoryResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/students/{code}": {
      post: {
        tags: ["Students"],
        summary: "Enroll in a class",
        operationId: "enrollInClass",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the STUDENT role. No request body is required.",
        parameters: [
          {
            name: "code",
            in: "path",
            required: true,
            description: "Code of the active class to join.",
            schema: { type: "string", example: "BACKEND101" },
          },
        ],
        responses: {
          201: jsonResponse("Enrollment created.", {
            $ref: "#/components/schemas/EnrollmentResponse",
          }),
          400: jsonResponse("The student is already enrolled.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          404: jsonResponse("Active class not found.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/teachers": {
      post: {
        tags: ["Attendance"],
        summary: "Mark attendance for a student today",
        operationId: "markAttendance",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the TEACHER role.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/MarkAttendanceRequest" },
            },
          },
        },
        responses: {
          201: jsonResponse("Attendance marked.", {
            $ref: "#/components/schemas/AttendanceResponse",
          }),
          400: jsonResponse("Attendance was already marked today or the request is invalid.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          404: jsonResponse("Class not found or student is not enrolled.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/teachers/{classCode}/attendance/{studentId}": {
      patch: {
        tags: ["Attendance"],
        summary: "Update a student's attendance for today",
        operationId: "updateAttendance",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the TEACHER role.",
        parameters: [
          {
            name: "classCode",
            in: "path",
            required: true,
            description: "Class code.",
            schema: { type: "string", example: "BACKEND101" },
          },
          {
            name: "studentId",
            in: "path",
            required: true,
            description: "MongoDB ID of the student.",
            schema: { type: "string", example: "66f1a2b3c4d5e6f789012345" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateAttendanceRequest" },
            },
          },
        },
        responses: {
          200: jsonResponse("Attendance updated.", {
            $ref: "#/components/schemas/AttendanceResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          404: jsonResponse("Class or today's attendance record not found.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/teachers/{classCode}/daily": {
      get: {
        tags: ["Attendance"],
        summary: "Get a daily attendance summary",
        operationId: "getDailyAttendanceSummary",
        security: [{ bearerAuth: [] }],
        description: "Requires a valid JWT and the TEACHER role.",
        parameters: [
          {
            name: "classCode",
            in: "path",
            required: true,
            description: "Class code.",
            schema: { type: "string", example: "BACKEND101" },
          },
          {
            name: "date",
            in: "query",
            required: false,
            description: "Date to summarize; defaults to today.",
            schema: { type: "string", format: "date", example: "2026-09-26" },
          },
        ],
        responses: {
          200: jsonResponse("Daily summary including marked and unmarked students.", {
            $ref: "#/components/schemas/DailyAttendanceResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          404: jsonResponse("Class not found for the authenticated teacher.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
    "/api/teachers/export/{classCode}": {
      get: {
        tags: ["Attendance"],
        summary: "Export attendance records",
        operationId: "exportAttendance",
        security: [{ bearerAuth: [] }],
        description:
          "Requires a valid JWT and the TEACHER role. JSON is the default format; CSV is returned as a downloadable text/csv attachment.",
        parameters: [
          {
            name: "classCode",
            in: "path",
            required: true,
            description: "Class code.",
            schema: { type: "string", example: "BACKEND101" },
          },
          {
            name: "date",
            in: "query",
            required: false,
            description: "Date to export; defaults to today.",
            schema: { type: "string", format: "date", example: "2026-09-26" },
          },
          {
            name: "format",
            in: "query",
            required: false,
            description: "Export format (defaults to json).",
            schema: { type: "string", enum: ["json", "csv"], default: "json" },
          },
        ],
        responses: {
          200: {
            description: "Attendance records in the requested format.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AttendanceExportResponse" },
              },
              "text/csv": {
                schema: { type: "string", example: "Student Name,Username,Date,Status" },
                headers: {
                  "Content-Disposition": {
                    description: "Suggested download filename.",
                    schema: { type: "string" },
                  },
                },
              },
            },
          },
          400: jsonResponse("The format must be json or csv.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          401: jsonResponse("Authentication or role check failed.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
          404: jsonResponse("Class not found for the authenticated teacher.", {
            $ref: "#/components/schemas/ErrorResponse",
          }),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Use the token returned by signup or login.",
      },
    },
    schemas: {
      ApiResponse: {
        type: "object",
        required: ["status", "message", "statusCode", "data"],
        properties: {
          status: { type: "string", enum: ["SUCCESS", "FAIL", "ERROR"] },
          message: {
            oneOf: [
              { type: "string" },
              { type: "array", items: { type: "object" } },
            ],
          },
          statusCode: { type: "integer" },
          data: {},
        },
      },
      ErrorResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          {
            type: "object",
            properties: {
              data: { type: "object", nullable: true },
            },
          },
        ],
      },
      AuthenticatedUserResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          {
            type: "object",
            properties: {
              data: {
                type: "object",
                required: ["user"],
                properties: {
                  user: {
                    type: "object",
                    required: ["id", "userName", "name", "email", "role", "token"],
                    properties: {
                      id: { type: "string", example: "66f1a2b3c4d5e6f789012345" },
                      userName: { type: "string", example: "student1" },
                      name: { type: "string", example: "Student One" },
                      email: { type: "string", format: "email", example: "student@example.com" },
                      role: { type: "string", enum: ["STUDENT", "TEACHER"] },
                      token: { type: "string", description: "JWT bearer token." },
                    },
                  },
                },
              },
            },
          },
        ],
      },
      SignupRequest: {
        type: "object",
        required: ["userName", "name", "email", "password"],
        properties: {
          userName: { type: "string", example: "student1" },
          name: { type: "string", example: "Student One" },
          email: { type: "string", format: "email", example: "student@example.com" },
          password: { type: "string", minLength: 6, maxLength: 12, example: "secret123" },
          role: {
            type: "string",
            enum: ["STUDENT", "TEACHER"],
            default: "STUDENT",
            description: "Optional; defaults to STUDENT.",
          },
        },
      },
      LoginRequest: {
        type: "object",
        required: ["userName", "password"],
        properties: {
          userName: { type: "string", example: "student1" },
          password: { type: "string", example: "secret123" },
        },
      },
      ScheduleEntry: {
        type: "object",
        required: ["dayOfWeek", "startTime", "endTime"],
        properties: {
          dayOfWeek: {
            type: "string",
            enum: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
          },
          startTime: { type: "string", pattern: "^(?:[01]\\d|2[0-3]):[0-5]\\d$", example: "09:00" },
          endTime: { type: "string", pattern: "^(?:[01]\\d|2[0-3]):[0-5]\\d$", example: "11:00" },
        },
      },
      CreateClassRequest: {
        type: "object",
        required: ["className", "description", "code", "schedule"],
        properties: {
          className: { type: "string", example: "Backend Development" },
          description: { type: "string", example: "Node.js and API development" },
          code: { type: "string", example: "BACKEND101" },
          schedule: { type: "array", minItems: 1, items: { $ref: "#/components/schemas/ScheduleEntry" } },
          status: { type: "string", enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
        },
      },
      UpdateClassRequest: {
        type: "object",
        minProperties: 1,
        properties: {
          className: { type: "string" },
          description: { type: "string" },
          code: { type: "string" },
          schedule: { type: "array", items: { $ref: "#/components/schemas/ScheduleEntry" } },
          status: { type: "string", enum: ["ACTIVE", "INACTIVE"] },
        },
      },
      Class: {
        type: "object",
        properties: {
          _id: { type: "string", example: "66f1a2b3c4d5e6f789012345" },
          teacher: {
            oneOf: [
              { type: "string", example: "66f1a2b3c4d5e6f789012346" },
              {
                type: "object",
                properties: { name: { type: "string", example: "Teacher One" } },
              },
            ],
          },
          className: { type: "string" },
          description: { type: "string" },
          code: { type: "string", example: "BACKEND101" },
          schedule: { type: "array", items: { $ref: "#/components/schemas/ScheduleEntry" } },
          status: { type: "string", enum: ["ACTIVE", "INACTIVE"] },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      ClassResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          { type: "object", properties: { data: { $ref: "#/components/schemas/Class" } } },
        ],
      },
      ClassListResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          {
            type: "object",
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Class" } },
            },
          },
        ],
      },
      Enrollment: {
        type: "object",
        properties: {
          student: { type: "string", example: "66f1a2b3c4d5e6f789012345" },
          class: { type: "string", example: "BACKEND101" },
          enrollmentDate: { type: "string", format: "date-time" },
        },
      },
      EnrollmentResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          { type: "object", properties: { data: { $ref: "#/components/schemas/Enrollment" } } },
        ],
      },
      EnrollmentListResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          {
            type: "object",
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Enrollment" } },
            },
          },
        ],
      },
      MarkAttendanceRequest: {
        type: "object",
        required: ["studentId", "classCode", "status"],
        properties: {
          studentId: { type: "string", example: "66f1a2b3c4d5e6f789012345" },
          classCode: { type: "string", example: "BACKEND101" },
          status: { type: "string", enum: ["PRESENT", "ABSENT"] },
          participation: { type: "number", minimum: 0, maximum: 5, default: 0 },
          notes: { type: "string" },
        },
      },
      UpdateAttendanceRequest: {
        type: "object",
        minProperties: 1,
        properties: {
          status: { type: "string", enum: ["PRESENT", "ABSENT"] },
          participation: { type: "number", minimum: 0, maximum: 5 },
          notes: { type: "string" },
        },
      },
      Attendance: {
        type: "object",
        properties: {
          class: { type: "string", example: "BACKEND101" },
          student: {
            oneOf: [
              { type: "string", example: "66f1a2b3c4d5e6f789012345" },
              {
                type: "object",
                properties: {
                  name: { type: "string" },
                  userName: { type: "string" },
                },
              },
            ],
          },
          date: { type: "string", format: "date-time" },
          status: { type: "string", enum: ["PRESENT", "ABSENT"] },
          participationScore: { type: "number", minimum: 0, maximum: 5 },
          markedBy: {
            oneOf: [
              { type: "string", example: "66f1a2b3c4d5e6f789012346" },
              {
                type: "object",
                properties: { name: { type: "string" } },
              },
            ],
          },
          notes: { type: "string" },
        },
      },
      AttendanceResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          { type: "object", properties: { data: { $ref: "#/components/schemas/Attendance" } } },
        ],
      },
      AttendanceHistoryResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          {
            type: "object",
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Attendance" } },
            },
          },
        ],
      },
      DailyAttendanceResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          {
            type: "object",
            properties: {
              data: {
                type: "object",
                required: ["class", "classCode", "date", "totalStudents", "present", "absent", "notMarked", "students"],
                properties: {
                  class: { type: "string" },
                  classCode: { type: "string" },
                  date: { type: "string", format: "date-time" },
                  totalStudents: { type: "integer" },
                  present: { type: "integer" },
                  absent: { type: "integer" },
                  notMarked: { type: "integer" },
                  students: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        student: { type: "string" },
                        studentId: { type: "string" },
                        userName: { type: "string" },
                        status: { type: "string", enum: ["PRESENT", "ABSENT", "NOT_MARKED"] },
                        participationScore: { type: "number" },
                        notes: { type: "string" },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
      AttendanceExportResponse: {
        allOf: [
          { $ref: "#/components/schemas/ApiResponse" },
          {
            type: "object",
            properties: {
              data: { type: "array", items: { $ref: "#/components/schemas/Attendance" } },
            },
          },
        ],
      },
    },
  },
};

export default swaggerDocument;
