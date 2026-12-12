export interface CsvCardProps {
  name: string;
  dataRef: { source: "filesystem"; schemaId: "csv.v1"; locator: string; snapshotId: string };
}

export function describeCsv(props: CsvCardProps) {
  return [{id:"dataset", role:"paragraph" as const, text:props.name}];
}
