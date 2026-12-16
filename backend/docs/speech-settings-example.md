# Retell AI Speech Settings Implementation

This document explains how to use the speech settings feature in your Retell AI agents.

## Available Speech Settings

### 1. Background Sound

- **Field**: `speechSettings.backgroundSound`
- **Type**: String
- **Default**: "none"
- **Description**: Configure background audio during calls
- **Options**: "none", "call-center", "coffee-shop", "convention-hall", "summer-outdoor", "mountain-outdoor", "static-noise"

### 2. Ambient Sound Volume

- **Field**: `speechSettings.ambientSoundVolume`
- **Type**: Number
- **Range**: 0-2
- **Default**: 1.0
- **Description**: Control the volume of the background ambient sound

### 3. Responsiveness

- **Field**: `speechSettings.responsiveness`
- **Type**: Number
- **Range**: 1-10 (converted to 0-1 internally)
- **Default**: 1 (fastest response)
- **Description**: Control how fast the agent responds after users finish speaking
- **Note**: Lower values = slower responses (good for elderly users)

### 4. Interruption Sensitivity

- **Field**: `speechSettings.interruptionSensitivity`
- **Type**: Number
- **Range**: 1-10 (converted to 0-1 internally)
- **Default**: 1 (highest sensitivity)
- **Description**: Control how sensitively AI can be interrupted by human speech
- **Note**: Lower values = more resilient to background noise

### 5. Enable Backchanneling

- **Field**: `speechSettings.enableBackchanneling`
- **Type**: Boolean
- **Default**: false
- **Description**: Enable agent to use affirmations like "yeah" or "uh-huh" during conversations

### 6. Backchannel Frequency

- **Field**: `speechSettings.backchannelFrequency`
- **Type**: Number
- **Range**: 0-1
- **Default**: 0.8
- **Description**: How often the agent uses backchanneling when enabled

### 7. Backchannel Words

- **Field**: `speechSettings.backchannelWords`
- **Type**: Array of Strings
- **Default**: [] (uses default words)
- **Description**: Custom words for backchanneling
- **Example**: `["yeah", "uh-huh", "got it"]`

### 8. Voice Speed

- **Field**: `speechSettings.voiceSpeed`
- **Type**: Number
- **Range**: 0.5-2
- **Default**: 1
- **Description**: Speed of the agent's speech

### 9. Volume

- **Field**: `speechSettings.volume`
- **Type**: Number
- **Range**: 0-2
- **Default**: 1
- **Description**: Volume of the agent's speech

### 10. Enable Speech Normalization

- **Field**: `speechSettings.enableSpeechNormalization`
- **Type**: Boolean
- **Default**: false
- **Description**: Convert text elements like numbers, currency, and dates into human-like spoken forms for more consistent speech synthesis

### 11. Reminder Message Frequency

- **Field**: `speechSettings.reminderMessageFrequency`
- **Type**: Object
- **Default**: `{ seconds: 10, times: 1 }`
- **Description**: Control how often AI sends reminder messages
- **Properties**:
  - `seconds`: How often to send reminders (in seconds)
  - `times`: How many times to send reminders

## API Usage Examples

### Creating an Agent with Speech Settings

```javascript
const agentData = {
  name: "Customer Service Agent",
  provider: "retell",
  model: "gpt-4o",
  temperature: 0.7,
  maxTokens: 500,
  systemPrompt: "You are a helpful customer service agent...",
  firstMessage: "Hello! How can I help you today?",

  // Speech Settings
  speechSettings: {
    backgroundSound: "call-center",
    ambientSoundVolume: 0.8, // 80% volume for background sound
    responsiveness: 3, // 1-10 scale (converted to 0-1 internally)
    interruptionSensitivity: 5, // 1-10 scale (converted to 0-1 internally)
    enableBackchanneling: true,
    backchannelFrequency: 0.8, // How often to use backchanneling
    backchannelWords: ["yeah", "uh-huh", "got it"], // Custom words
    voiceSpeed: 1.2, // Slightly faster speech
    volume: 1.0, // Normal volume
    enableSpeechNormalization: true, // Convert numbers, dates, currency to spoken form
    reminderMessageFrequency: {
      seconds: 15,
      times: 2,
    },
  },
};

// POST /api/agents
const response = await fetch("/api/agents", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer YOUR_TOKEN",
  },
  body: JSON.stringify(agentData),
});
```

### Updating an Agent's Speech Settings

```javascript
const updateData = {
  speechSettings: {
    responsiveness: 5, // Make agent respond more slowly
    enableBackchanneling: false, // Disable backchanneling
    reminderMessageFrequency: {
      seconds: 30,
      times: 1,
    },
  },
};

// PUT /api/agents/{agentId}
const response = await fetch(`/api/agents/${agentId}`, {
  method: "PUT",
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer YOUR_TOKEN",
  },
  body: JSON.stringify(updateData),
});
```

### Frontend Form Example

```html
<form id="speechSettingsForm">
  <h3>Speech Settings</h3>

  <!-- Background Sound -->
  <div class="form-group">
    <label for="backgroundSound">Background Sound:</label>
    <select id="backgroundSound" name="speechSettings.backgroundSound">
      <option value="none">None</option>
      <option value="call_center">Call Center</option>
      <option value="office">Office</option>
      <option value="cafe">Cafe</option>
    </select>
  </div>

  <!-- Responsiveness -->
  <div class="form-group">
    <label for="responsiveness">Responsiveness (1-10):</label>
    <input
      type="range"
      id="responsiveness"
      name="speechSettings.responsiveness"
      min="1"
      max="10"
      value="1"
    />
    <span id="responsivenessValue">1</span>
  </div>

  <!-- Interruption Sensitivity -->
  <div class="form-group">
    <label for="interruptionSensitivity"
      >Interruption Sensitivity (1-10):</label
    >
    <input
      type="range"
      id="interruptionSensitivity"
      name="speechSettings.interruptionSensitivity"
      min="1"
      max="10"
      value="1"
    />
    <span id="interruptionValue">1</span>
  </div>

  <!-- Enable Backchanneling -->
  <div class="form-group">
    <label>
      <input
        type="checkbox"
        id="enableBackchanneling"
        name="speechSettings.enableBackchanneling"
      />
      Enable Backchanneling (affirmations like "yeah", "uh-huh")
    </label>
  </div>

  <!-- Enable Speech Normalization -->
  <div class="form-group">
    <label>
      <input
        type="checkbox"
        id="enableSpeechNormalization"
        name="speechSettings.enableSpeechNormalization"
      />
      Enable Speech Normalization (convert numbers, dates, currency to words)
    </label>
  </div>

  <!-- Reminder Message Frequency -->
  <div class="form-group">
    <label for="reminderSeconds">Reminder every (seconds):</label>
    <input
      type="number"
      id="reminderSeconds"
      name="speechSettings.reminderMessageFrequency.seconds"
      min="5"
      max="300"
      value="10"
    />

    <label for="reminderTimes">Number of reminders:</label>
    <input
      type="number"
      id="reminderTimes"
      name="speechSettings.reminderMessageFrequency.times"
      min="1"
      max="5"
      value="1"
    />
  </div>

  <button type="submit">Save Speech Settings</button>
</form>
```

### JavaScript Form Handling

```javascript
document
  .getElementById("speechSettingsForm")
  .addEventListener("submit", async (e) => {
    e.preventDefault();

    const formData = new FormData(e.target);
    const speechSettings = {
      backgroundSound: formData.get("speechSettings.backgroundSound"),
      responsiveness: parseInt(formData.get("speechSettings.responsiveness")),
      interruptionSensitivity: parseInt(
        formData.get("speechSettings.interruptionSensitivity")
      ),
      enableBackchanneling:
        formData.get("speechSettings.enableBackchanneling") === "on",
      enableSpeechNormalization:
        formData.get("speechSettings.enableSpeechNormalization") === "on",
      reminderMessageFrequency: {
        seconds: parseInt(
          formData.get("speechSettings.reminderMessageFrequency.seconds")
        ),
        times: parseInt(
          formData.get("speechSettings.reminderMessageFrequency.times")
        ),
      },
    };

    try {
      const response = await fetch(`/api/agents/${agentId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer YOUR_TOKEN",
        },
        body: JSON.stringify({ speechSettings }),
      });

      if (response.ok) {
        console.log("Speech settings updated successfully");
      } else {
        console.error("Failed to update speech settings");
      }
    } catch (error) {
      console.error("Error updating speech settings:", error);
    }
  });

// Update slider values in real-time
document.getElementById("responsiveness").addEventListener("input", (e) => {
  document.getElementById("responsivenessValue").textContent = e.target.value;
});

document
  .getElementById("interruptionSensitivity")
  .addEventListener("input", (e) => {
    document.getElementById("interruptionValue").textContent = e.target.value;
  });
```

## Best Practices

1. **Responsiveness**: Use lower values (1-3) for elderly users or complex conversations
2. **Interruption Sensitivity**: Use lower values (1-3) in noisy environments
3. **Backchanneling**: Enable for more natural conversations, disable for formal interactions
4. **Speech Normalization**: Always enable for better pronunciation of numbers and dates
5. **Background Sound**: Use sparingly and test with different audiences

## Testing Your Settings

After updating speech settings, test your agent with:

1. Different types of users (young, elderly, non-native speakers)
2. Various environments (quiet, noisy, echo-prone)
3. Different conversation types (simple, complex, technical)

## Troubleshooting

- If the agent responds too quickly: Increase responsiveness value
- If the agent gets interrupted too easily: Decrease interruption sensitivity
- If numbers/dates are mispronounced: Enable speech normalization
- If conversations feel robotic: Enable backchanneling
