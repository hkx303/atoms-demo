import { platformModelStatus, providerCatalog } from "../../../../lib/model-provider";
import { getPlatformDailyLimit } from "../../../../lib/platform-quota";

export async function GET() {
  return Response.json({
    platform: {
      ...platformModelStatus(),
      dailyLimit: getPlatformDailyLimit(),
    },
    providers: providerCatalog,
  });
}
