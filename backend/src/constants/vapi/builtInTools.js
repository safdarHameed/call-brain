const builtinTools = (serverUrl) => [
  {
    type: "function",
    async: false,
    function: {
      name: "check_availability",
      strict: false,
      description:
        "Check free appointment slots for a given date range and timezone.",
      parameters: {
        type: "object",
        properties: {
          startDate: {
            type: "string",
            description:
              "ISO or epoch start date.",
          },
          endDate: {
            type: "string",
            description:
              "ISO or epoch end date.",
          },
          timezone: {
            type: "string",
            description: "IANA timezone, e.g. Asia/Karachi",
          },
        },
        required: ["startDate", "endDate"],
      },
    },
    server: { url: serverUrl },
    isBuiltIn: true,
  },
  {
    type: "function",
    async: false,
    function: {
      name: "book_appointment",
      strict: false,
      description:
        "Book an appointment for a contact at a chosen time. Use {{now}} to get the current date and time for accurate appointment scheduling.",
      parameters: {
        type: "object",
        properties: {
          startTime: {
            type: "string",
            description:
              "ISO start time. Use {{now}} to reference the current date and time when calculating appointment times.",
          },
          phone: { type: "string", description: "Contact phone" },
          name: { type: "string", description: "Contact name" },
          email: { type: "string", description: "Contact email" },
          timezone: { type: "string", description: "Contact timezone" },
          title: { type: "string", description: "Optional title" },
        },
        required: ["startTime", "phone", "name"],
      },
    },
    server: { url: serverUrl },
    isBuiltIn: true,
  },
];

module.exports = { builtinTools };
