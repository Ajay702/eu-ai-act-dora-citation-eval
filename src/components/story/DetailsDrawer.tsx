import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export type DetailsTab = 'questions' | 'compare' | 'source' | 'method'

export function DetailsDrawer({ open, onOpenChange, tab, onTab, questions, compare, source, method }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  tab: DetailsTab
  onTab: (t: DetailsTab) => void
  questions: ReactNode
  compare: ReactNode
  source: ReactNode
  method: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-[min(1400px,94vw)] flex-col bg-[#fbfbfd] shadow-2xl outline-none">
          <Tabs value={tab} onValueChange={(v) => onTab(v as DetailsTab)} className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center gap-6 border-b border-slate-200 bg-white px-8 py-5">
              <Dialog.Title className="text-[26px] font-semibold tracking-tight">Details</Dialog.Title>
              <Dialog.Description className="sr-only">Every question, run comparisons, your own answers and the scoring method.</Dialog.Description>
              <TabsList>
                <TabsTrigger value="questions">All questions</TabsTrigger>
                <TabsTrigger value="compare">Compare runs</TabsTrigger>
                <TabsTrigger value="source">Your own answers</TabsTrigger>
                <TabsTrigger value="method">How it’s scored</TabsTrigger>
              </TabsList>
              <Dialog.Close aria-label="Close details" className="ml-auto flex size-11 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                <X className="size-6" />
              </Dialog.Close>
            </div>
            <div className="scroll-thin min-h-0 flex-1 overflow-auto p-8">
              <TabsContent value="questions">{questions}</TabsContent>
              <TabsContent value="compare">{compare}</TabsContent>
              <TabsContent value="source">{source}</TabsContent>
              <TabsContent value="method">{method}</TabsContent>
            </div>
          </Tabs>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
