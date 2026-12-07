import { OpenFeature } from '@openfeature/server-sdk';
import { createConfidenceServerProvider } from '@spotify-confidence/openfeature-server-provider-local';

const provider = createConfidenceServerProvider({
  flagClientSecret: process.env.CONFIDENCE_FLAG_CLIENT_SECRET!,
  encryptionKey: process.env.CONFIDENCE_CLIENT_ENCRYPTION_KEY!,
});

await OpenFeature.setProviderAndWait(provider);
