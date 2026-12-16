/**
 * Stripe Setup Script
 * Helps configure Stripe Connect for the application
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

class StripeSetup {
  constructor() {
    this.envPath = path.join(__dirname, '.env');
    this.envExamplePath = path.join(__dirname, '.env.example');
  }

  async setup() {
    console.log('🔧 Stripe Connect Setup Wizard');
    console.log('================================\n');

    console.log('This wizard will help you configure Stripe Connect for your application.');
    console.log('You\'ll need your Stripe API keys from: https://dashboard.stripe.com/apikeys\n');

    // Check if .env exists
    if (!fs.existsSync(this.envPath)) {
      console.log('📄 Creating .env file from .env.example...');
      if (fs.existsSync(this.envExamplePath)) {
        fs.copyFileSync(this.envExamplePath, this.envPath);
        console.log('✅ .env file created\n');
      } else {
        console.log('❌ .env.example not found. Please create it first.');
        return;
      }
    }

    // Read current .env
    let envContent = fs.readFileSync(this.envPath, 'utf8');

    // Get Stripe keys
    console.log('🔑 Stripe API Keys Configuration');
    console.log('Please enter your Stripe API keys (from https://dashboard.stripe.com/apikeys):\n');

    const secretKey = await question('Stripe Secret Key (sk_test_... or sk_live_...): ');
    const publishableKey = await question('Stripe Publishable Key (pk_test_... or pk_live_...): ');

    // Update .env content
    envContent = this.updateEnvVariable(envContent, 'STRIPE_SECRET_KEY', secretKey);
    envContent = this.updateEnvVariable(envContent, 'STRIPE_PUBLISHABLE_KEY', publishableKey);

    console.log('\n🌐 Application Configuration');
    const frontendUrl = await question('Frontend URL (default: http://localhost:3000): ') || 'http://localhost:3000';
    envContent = this.updateEnvVariable(envContent, 'FRONTEND_URL', frontendUrl);

    // Write updated .env
    fs.writeFileSync(this.envPath, envContent);

    console.log('\n✅ Configuration saved to .env file');

    // Instructions for webhooks
    console.log('\n🔗 Webhook Configuration');
    console.log('To complete the setup, you need to configure webhooks in your Stripe dashboard:');
    console.log('\n1. Go to: https://dashboard.stripe.com/webhooks');
    console.log('2. Click "Add endpoint"');
    console.log('3. Add these endpoints:');
    console.log('   - Endpoint URL: http://your-domain.com/api/webhooks/stripe');
    console.log('   - Events: account.updated, account.application.deauthorized');
    console.log('4. Copy the webhook signing secret and add it to your .env file as STRIPE_WEBHOOK_SECRET');

    console.log('\n🧪 Testing');
    console.log('For local development, you can use Stripe CLI to forward webhooks:');
    console.log('1. Install Stripe CLI: https://stripe.com/docs/stripe-cli');
    console.log('2. Login: stripe login');
    console.log('3. Forward webhooks: stripe listen --forward-to localhost:4000/api/webhooks/stripe');
    console.log('4. Copy the webhook signing secret from the CLI output to your .env file');

    console.log('\n🚀 Next Steps');
    console.log('1. Start your server: npm run dev');
    console.log('2. Test the integration: node test_stripe_connect.js');
    console.log('3. Check the API documentation: docs/stripe-connect-api.md');
    console.log('\n💡 Stripe Connect Express Accounts');
    console.log('This implementation uses Express accounts for streamlined onboarding.');
    console.log('Users will complete onboarding on Stripe-hosted pages.');

    rl.close();
  }

  updateEnvVariable(content, key, value) {
    const regex = new RegExp(`^${key}=.*$`, 'm');
    const newLine = `${key}=${value}`;
    
    if (regex.test(content)) {
      return content.replace(regex, newLine);
    } else {
      return content + `\n${newLine}`;
    }
  }

  async checkStripeConnection() {
    console.log('🔍 Checking Stripe Connection...');
    
    try {
      require('dotenv').config();
      
      if (!process.env.STRIPE_SECRET_KEY) {
        console.log('❌ STRIPE_SECRET_KEY not found in environment variables');
        return false;
      }

      const Stripe = require('stripe');
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

      // Test the connection
      await stripe.accounts.list({ limit: 1 });
      console.log('✅ Stripe connection successful');
      return true;
    } catch (error) {
      console.log('❌ Stripe connection failed:', error.message);
      return false;
    }
  }

  async validateSetup() {
    console.log('🔍 Validating Stripe Setup...\n');

    // Check .env file
    if (!fs.existsSync(this.envPath)) {
      console.log('❌ .env file not found');
      return false;
    }

    require('dotenv').config();

    const requiredVars = [
      'STRIPE_SECRET_KEY',
      'STRIPE_PUBLISHABLE_KEY',
      'FRONTEND_URL'
    ];

    let allValid = true;

    for (const varName of requiredVars) {
      if (process.env[varName]) {
        console.log(`✅ ${varName}: configured`);
      } else {
        console.log(`❌ ${varName}: missing`);
        allValid = false;
      }
    }

    if (allValid) {
      console.log('\n🔍 Testing Stripe connection...');
      const connectionValid = await this.checkStripeConnection();
      return connectionValid;
    }

    return false;
  }
}

// CLI interface
async function main() {
  const setup = new StripeSetup();
  const args = process.argv.slice(2);

  if (args.includes('--validate')) {
    const isValid = await setup.validateSetup();
    process.exit(isValid ? 0 : 1);
  } else if (args.includes('--check')) {
    const isConnected = await setup.checkStripeConnection();
    process.exit(isConnected ? 0 : 1);
  } else {
    await setup.setup();
  }
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = StripeSetup;