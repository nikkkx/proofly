import { ProoflyWorkspace } from "@/components/proofly/ProoflyWorkspace";
import { getDemoPacks } from "@/lib/proofly/demo-packs";

export default async function HomePage() {
  const demoPacks = await getDemoPacks();
  return <ProoflyWorkspace initialDemoPacks={demoPacks} />;
}
