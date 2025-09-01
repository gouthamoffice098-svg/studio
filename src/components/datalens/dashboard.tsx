'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarInset,
  SidebarTrigger,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarSeparator,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import {
  Upload,
  Filter,
  Sigma,
  Plus,
  X,
  Sparkles,
  Download,
  FileJson,
  FileText,
  Table,
  BarChart2,
  ExternalLink,
  Database,
  Type,
  Settings2,
} from 'lucide-react';
import { DataLensLogo } from '@/components/icons';
import { parseData, exportData } from '@/lib/data-utils';
import { DataTable } from './data-table';
import { DataChart } from './data-chart';
import { suggestAggregationRules } from '@/ai/flows/suggest-aggregation-rules';
import { Badge } from '../ui/badge';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '../ui/collapsible';
import { Separator } from '../ui/separator';

type Row = Record<string, any>;
type DataSet = {
  id: string;
  name: string;
  data: Row[];
};
type Filter = { id: string; column: string; operator: string; value: any };
type Aggregation = { id:string; metricColumn: string; method: 'SUM' | 'AVERAGE' | 'COUNT' | 'MEDIAN' | 'MODE' };

const aggregationMethods = ['SUM', 'AVERAGE', 'COUNT', 'MEDIAN', 'MODE'] as const;
const filterOperators = ['=', '!=', '>', '<', '>=', '<='] as const;

export function Dashboard() {
  const [datasets, setDatasets] = useState<DataSet[]>([]);
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);
  
  const [filters, setFilters] = useState<Filter[]>([]);
  const [groupBy, setGroupBy] = useState<string | null>(null);
  const [aggregations, setAggregations] = useState<Aggregation[]>([]);
  
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<{ suggestedRules: string[], explanation: string } | null>(null);
  const [aiDataChars, setAiDataChars] = useState('');
  const [aiUserGoals, setAiUserGoals] = useState('');

  const { toast } = useToast();
  
  const activeDataset = useMemo(() => {
    return datasets.find(d => d.id === activeDatasetId);
  }, [datasets, activeDatasetId]);
  
  const rawData = useMemo(() => activeDataset?.data ?? [], [activeDataset]);

  const columns = useMemo(() => {
    if (!rawData || rawData.length === 0) return [];
    const firstRow = rawData[0];
    return Object.keys(firstRow).map(key => ({
      name: key,
      type: typeof firstRow[key] === 'number' ? 'number' : 'string'
    }));
  }, [rawData]);


  const handleDataImport = async (file: File | null, url?: string) => {
    try {
      let fileContent: string;
      let fileType: 'csv' | 'json';
      let fileName: string;

      if (file) {
        fileName = file.name;
        fileContent = await file.text();
        fileType = file.name.endsWith('.csv') ? 'csv' : 'json';
      } else if (url) {
        fileName = url.split('/').pop() || 'imported_data';
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Failed to fetch from URL: ${response.statusText}`);
        const contentType = response.headers.get('content-type');
        fileContent = await response.text();
        fileType = contentType?.includes('json') ? 'json' : 'csv';
      } else {
        return;
      }
      
      const parsedData = parseData(fileContent, fileType);
      if (parsedData.length === 0) throw new Error('No data found or file is empty.');
      
      const newDataset: DataSet = {
        id: crypto.randomUUID(),
        name: fileName,
        data: parsedData,
      };

      setDatasets(prev => [...prev, newDataset]);
      setActiveDatasetId(newDataset.id);

      toast({ title: 'Success', description: 'Data imported successfully.' });
    } catch (error) {
      console.error(error);
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
      toast({ variant: 'destructive', title: 'Import Failed', description: errorMessage });
    }
  };

  const addFilter = () => {
    setFilters([...filters, { id: crypto.randomUUID(), column: '', operator: '=', value: '' }]);
  };

  const updateFilter = (id: string, newFilter: Partial<Filter>) => {
    setFilters(filters.map(f => f.id === id ? { ...f, ...newFilter } : f));
  };
  
  const removeFilter = (id: string) => {
    setFilters(filters.filter(f => f.id !== id));
  };

  const addAggregation = () => {
    setAggregations([...aggregations, { id: crypto.randomUUID(), metricColumn: '', method: 'SUM' }]);
  }

  const updateAggregation = (id: string, newAgg: Partial<Aggregation>) => {
    setAggregations(aggregations.map(a => a.id === id ? {...a, ...newAgg} : a));
  }

  const removeAggregation = (id: string) => {
    setAggregations(aggregations.filter(a => a.id !== id));
  }
  
  const resetAnalysis = () => {
    setFilters([]);
    setGroupBy(null);
    setAggregations([]);
  }

  const processedData = useMemo(() => {
    if (rawData.length === 0) return [];

    let filtered = rawData.filter(row => {
      return filters.every(filter => {
        if (!filter.column || !filter.operator) return true;
        const rowValue = row[filter.column];
        const filterValue = columns.find(c => c.name === filter.column)?.type === 'number' ? Number(filter.value) : filter.value;
        switch (filter.operator) {
          case '=': return rowValue == filterValue;
          case '!=': return rowValue != filterValue;
          case '>': return rowValue > filterValue;
          case '<': return rowValue < filterValue;
          case '>=': return rowValue >= filterValue;
          case '<=': return rowValue <= filterValue;
          default: return true;
        }
      });
    });

    if (!groupBy || aggregations.length === 0) {
      return filtered;
    }

    const groups: Record<string, Row[]> = filtered.reduce((acc, row) => {
      const key = row[groupBy];
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(row);
      return acc;
    }, {});

    return Object.entries(groups).map(([key, groupRows]) => {
      const aggregatedRow: Row = { [groupBy]: key };
      
      aggregations.forEach(({ metricColumn, method }) => {
        if (!metricColumn) return;
        const newColName = `${method.toLowerCase()}_${metricColumn}`;
        const values = groupRows.map(r => r[metricColumn]).filter(v => v !== null && v !== undefined);
        const numericValues = values.filter(v => typeof v === 'number') as number[];
        
        if (method === 'COUNT') {
          aggregatedRow[newColName] = groupRows.length;
        } else if (numericValues.length > 0) {
          if (method === 'SUM') {
            aggregatedRow[newColName] = numericValues.reduce((a, b) => a + b, 0);
          } else if (method === 'AVERAGE') {
            aggregatedRow[newColName] = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
          } else if (method === 'MEDIAN') {
            const sorted = [...numericValues].sort((a,b) => a - b);
            const mid = Math.floor(sorted.length / 2);
            aggregatedRow[newColName] = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
          } else if (method === 'MODE') {
             const modeMap: Record<string, number> = {};
             let maxCount = 0;
             let modes: any[] = [];
             for (const val of values) {
               const valKey = String(val);
               modeMap[valKey] = (modeMap[valKey] || 0) + 1;
               if (modeMap[valKey] > maxCount) {
                 maxCount = modeMap[valKey];
                 modes = [val];
               } else if (modeMap[valKey] === maxCount) {
                 modes.push(val);
               }
             }
             aggregatedRow[newColName] = modes.length === values.length ? 'No mode' : modes.join(', ');
          }
        } else {
           if (method === 'MODE') {
            const modeMap: Record<string, number> = {};
            let maxCount = 0;
            let modes: any[] = [];
            for (const val of values) {
              const valKey = String(val);
              modeMap[valKey] = (modeMap[valKey] || 0) + 1;
              if (modeMap[valKey] > maxCount) {
                maxCount = modeMap[valKey];
                modes = [val];
              } else if (modeMap[valKey] === maxCount) {
                modes.push(val);
              }
            }
            aggregatedRow[newColName] = modes.length === values.length ? 'No mode' : modes.join(', ');
          } else {
            aggregatedRow[newColName] = 0;
          }
        }
      });
      
      return aggregatedRow;
    });

  }, [rawData, filters, groupBy, aggregations, columns]);
  
  const handleGetAiSuggestions = async () => {
    if (!aiDataChars || !aiUserGoals) {
      toast({ variant: 'destructive', title: 'Input missing', description: 'Please describe your data and goals.'});
      return;
    }
    setAiLoading(true);
    setAiSuggestions(null);
    try {
      const result = await suggestAggregationRules({
        dataCharacteristics: aiDataChars,
        userGoals: aiUserGoals,
      });
      setAiSuggestions(result);
    } catch (error) {
      console.error(error);
      toast({ variant: 'destructive', title: 'AI Error', description: 'Could not get suggestions.' });
    } finally {
      setAiLoading(false);
    }
  }

  const numericColumns = useMemo(() => columns.filter(c => c.type === 'number').map(c => c.name), [columns]);
  const allColumns = useMemo(() => columns.map(c => c.name), [columns]);
  const categoricalColumns = useMemo(() => columns.filter(c => c.type === 'string').map(c => c.name), [columns]);

  const DataImportDialog = () => {
    const [url, setUrl] = useState('');
    const [file, setFile] = useState<File | null>(null);

    return (
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import Data</DialogTitle>
          <DialogDescription>
            Upload a CSV/JSON file or provide a URL to an API endpoint.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="file-upload">Upload File</Label>
            <Input id="file-upload" type="file" accept=".csv,.json" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-grow border-t" />
            <span className="text-xs text-muted-foreground">OR</span>
            <div className="flex-grow border-t" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="url-input">Import from URL</Label>
            <Input id="url-input" placeholder="https://api.example.com/data" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => handleDataImport(file, url)}>Import</Button>
        </DialogFooter>
      </DialogContent>
    );
  };
  
  const AnalysisPanel = () => {
    const [isFilteringOpen, setFilteringOpen] = useState(true);
    const [isAggregationOpen, setAggregationOpen] = useState(true);

    return (
    <Card>
      <CardHeader>
        <CardTitle>Analysis Controls</CardTitle>
        <CardDescription>Define filters and aggregations to process your data.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        <Collapsible open={isFilteringOpen} onOpenChange={setFilteringOpen}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              <h4 className="text-lg font-semibold">Filtering</h4>
            </div>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm">
                <Settings2 className="h-4 w-4 mr-2" />
                {isFilteringOpen ? 'Hide' : 'Configure'}
              </Button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="mt-4">
             <div className="flex flex-col gap-2">
                  {filters.map((filter) => (
                    <Card key={filter.id} className="relative p-3 bg-muted/50">
                      <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-6 w-6" onClick={() => removeFilter(filter.id)}><X className="h-4 w-4" /></Button>
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <Select value={filter.column} onValueChange={(v) => updateFilter(filter.id, { column: v })}>
                          <SelectTrigger><SelectValue placeholder="Column" /></SelectTrigger>
                          <SelectContent>{columns.map(c => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                        </Select>
                        <Select value={filter.operator} onValueChange={(v) => updateFilter(filter.id, { operator: v as any })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{filterOperators.map(op => <SelectItem key={op} value={op}>{op}</SelectItem>)}</SelectContent>
                        </Select>
                        <Input placeholder="Value" value={filter.value} onChange={(e) => updateFilter(filter.id, { value: e.target.value })} />
                      </div>
                    </Card>
                  ))}
                </div>
                <Button variant="secondary" size="sm" className="mt-2 w-full" onClick={addFilter}><Plus className="mr-2 h-4 w-4"/> Add Filter</Button>
          </CollapsibleContent>
        </Collapsible>
        
        <Separator />

        <Collapsible open={isAggregationOpen} onOpenChange={setAggregationOpen}>
           <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sigma className="h-5 w-5" />
              <h4 className="text-lg font-semibold">Aggregation</h4>
            </div>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm">
                <Settings2 className="h-4 w-4 mr-2" />
                {isAggregationOpen ? 'Hide' : 'Configure'}
              </Button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="mt-4">
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label>Group By</Label>
                  <Select value={groupBy ?? ''} onValueChange={v => setGroupBy(v)}>
                    <SelectTrigger><SelectValue placeholder="Select column for grouping" /></SelectTrigger>
                    <SelectContent>{categoricalColumns.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                </div>

                {groupBy && (
                  <>
                    <div className="flex flex-col gap-2 mt-2">
                      {aggregations.map((agg) => {
                        const availableMethods =
                          columns.find(c => c.name === agg.metricColumn)?.type === 'number'
                            ? aggregationMethods
                            : (['COUNT', 'MODE'] as const);

                        return (
                         <Card key={agg.id} className="relative p-3 bg-muted/50">
                            <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-6 w-6" onClick={() => removeAggregation(agg.id)}><X className="h-4 w-4" /></Button>
                            <div className="grid grid-cols-2 gap-2 text-sm">
                              <Select value={agg.method} onValueChange={(v) => updateAggregation(agg.id, { method: v as any })}>
                                <SelectTrigger><SelectValue placeholder="Method" /></SelectTrigger>
                                <SelectContent>{availableMethods.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                              </Select>
                              <Select value={agg.metricColumn} onValueChange={(v) => updateAggregation(agg.id, { metricColumn: v })}>
                                <SelectTrigger><SelectValue placeholder="On Column" /></SelectTrigger>
                                <SelectContent>
                                  { (agg.method === 'COUNT' || agg.method === 'MODE' ? allColumns : numericColumns).map(c => <SelectItem key={c} value={c}>{c}</SelectItem>) }
                                </SelectContent>
                              </Select>
                            </div>
                         </Card>
                        )
                      })}
                    </div>
                    <Button variant="secondary" size="sm" className="mt-2 w-full" onClick={addAggregation}><Plus className="mr-2 h-4 w-4"/> Add Aggregation</Button>
                  </>
                )}
              </div>
          </CollapsibleContent>
        </Collapsible>
        
      </CardContent>
      <CardContent>
          <Button variant="outline" size="sm" onClick={resetAnalysis}>Reset Analysis</Button>
      </CardContent>
    </Card>
  )};

  return (
    <SidebarProvider>
      <Sidebar variant="sidebar" collapsible="icon">
        <SidebarHeader className="p-4">
          <div className="flex items-center gap-3">
            <DataLensLogo className="size-8 text-primary" />
            <h1 className="text-xl font-semibold group-data-[collapsible=icon]:hidden">
              DataLens
            </h1>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <Dialog>
              <DialogTrigger asChild>
                <Button className="w-full" variant="outline"><Upload className="mr-2" /> Import Data</Button>
              </DialogTrigger>
              <DataImportDialog />
            </Dialog>
          </SidebarGroup>

          {datasets.length > 0 && (
            <>
            <SidebarSeparator />
            <SidebarGroup>
                <SidebarGroupLabel className="flex items-center gap-2">
                  <Database />
                  Datasets
                </SidebarGroupLabel>
                <Select value={activeDatasetId ?? ''} onValueChange={id => setActiveDatasetId(id)}>
                  <SelectTrigger><SelectValue placeholder="Select dataset" /></SelectTrigger>
                  <SelectContent>
                    {datasets.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
            </SidebarGroup>
            </>
          )}

          {activeDataset && (
            <>
              <SidebarSeparator />
              <SidebarGroup>
                <SidebarGroupLabel className="flex items-center gap-2">
                  <Type />
                  Data Schema
                </SidebarGroupLabel>
                <div className="flex flex-col gap-1 text-sm mt-2">
                  {columns.map(col => (
                    <div key={col.name} className="flex justify-between items-center bg-muted/50 p-2 rounded-md group-data-[collapsible=icon]:hidden">
                      <span className="font-mono text-xs">{col.name}</span>
                      <Badge variant="secondary">{col.type}</Badge>
                    </div>
                  ))}
                </div>
              </SidebarGroup>
            </>
          )}

        </SidebarContent>
        <SidebarHeader className="mt-auto">
          <SidebarSeparator />
          <Dialog open={isAiModalOpen} onOpenChange={setIsAiModalOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="w-full"><Sparkles className="mr-2 text-primary" /> AI Suggestions</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>AI Rule Recommendations</DialogTitle>
                <DialogDescription>Get suggestions for aggregations based on your data and goals.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <Textarea placeholder="Describe your data characteristics (e.g., 'sales data with product category, price, and date columns')" value={aiDataChars} onChange={(e) => setAiDataChars(e.target.value)} />
                <Textarea placeholder="Describe your analysis goals (e.g., 'I want to see total sales per category per month')" value={aiUserGoals} onChange={(e) => setAiUserGoals(e.target.value)} />
              </div>
              {aiLoading && <p>Getting suggestions...</p>}
              {aiSuggestions && (
                <Card>
                  <CardHeader><CardTitle>Suggestions</CardTitle></CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-2">{aiSuggestions.explanation}</p>
                    <ul className="list-disc pl-5 space-y-1">
                      {aiSuggestions.suggestedRules.map((rule, i) => <li key={i}>{rule}</li>)}
                    </ul>
                  </CardContent>
                </Card>
              )}
              <DialogFooter>
                <Button onClick={handleGetAiSuggestions} disabled={aiLoading}>Get Suggestions</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </SidebarHeader>
      </Sidebar>
      <SidebarInset>
        <header className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-4">
            <SidebarTrigger className="md:hidden" />
            <h2 className="text-2xl font-bold">Dashboard</h2>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportData(processedData, 'csv')} disabled={processedData.length === 0}><FileText className="mr-2" /> Export CSV</Button>
            <Button variant="outline" onClick={() => exportData(processedData, 'json')} disabled={processedData.length === 0}><FileJson className="mr-2" /> Export JSON</Button>
          </div>
        </header>
        <main className="p-4 flex-grow">
          {datasets.length === 0 ? (
            <Card className="h-full flex items-center justify-center">
              <div className="text-center">
                <Upload className="mx-auto h-12 w-12 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-medium">No Data Imported</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Get started by importing a dataset.
                </p>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button className="mt-4"><Upload className="mr-2" /> Import Data</Button>
                  </DialogTrigger>
                  <DataImportDialog />
                </Dialog>
              </div>
            </Card>
          ) : !activeDataset ? (
             <Card className="h-full flex items-center justify-center">
              <div className="text-center">
                <Database className="mx-auto h-12 w-12 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-medium">No Dataset Selected</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Please select a dataset from the sidebar to view its data.
                </p>
              </div>
            </Card>
          ) : (
            <div className="grid md:grid-cols-3 gap-4 h-full">
              <div className="md:col-span-1">
                <AnalysisPanel />
              </div>
              <div className="md:col-span-2">
                <Tabs defaultValue="table" className="h-full flex flex-col">
                  <TabsList>
                    <TabsTrigger value="table"><Table className="mr-2"/> Table View</TabsTrigger>
                    <TabsTrigger value="chart"><BarChart2 className="mr-2"/> Chart View</TabsTrigger>
                  </TabsList>
                  <TabsContent value="table" className="flex-grow mt-4">
                    <DataTable data={processedData} />
                  </TabsContent>
                  <TabsContent value="chart" className="flex-grow mt-4">
                    <DataChart data={processedData} />
                  </TabsContent>
                </Tabs>
              </div>
            </div>
          )}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
