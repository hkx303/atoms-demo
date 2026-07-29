import { platformModelStatus, providerCatalog } from "../../../../lib/model-provider";

export async function GET() {
  return Response.json({
    platform: platformModelStatus(),
    providers: providerCatalog,
  });
}
