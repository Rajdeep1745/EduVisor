
"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarDays, PlusCircle, Loader2, Trash2, Pencil, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Link from 'next/link';
import { useResultsStore, type TimelineEvent } from "@/hooks/use-results-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { format, differenceInDays, parseISO, isPast } from 'date-fns';
import { callWebhook } from "@/lib/webhook-caller";

interface TimelineTrackerProps {
    career?: string;
    educationLevel?: string;
    isLocked?: boolean;
}

export function TimelineTracker({ career, educationLevel, isLocked = false }: TimelineTrackerProps) {
    const { timelineEvents, setTimelineEvents } = useResultsStore();
    const [isLoading, setIsLoading] = useState(false);
    const { toast } = useToast();

    // State for adding a new event
    const [newEventTitle, setNewEventTitle] = useState("");
    const [newEventDate, setNewEventDate] = useState("");

    // State for editing an event
    const [editingEvent, setEditingEvent] = useState<TimelineEvent | null>(null);
    const [editEventTitle, setEditEventTitle] = useState("");
    const [editEventDate, setEditEventDate] = useState("");
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

    const fetchEvents = useCallback(async () => {
        if (!career || !educationLevel) return;
        
        setIsLoading(true);
        const currentDate = new Date().toISOString().split('T')[0];
        try {
            const promptToAi = `You are an expert career counselor for students in India. The current date is ${currentDate}.
Based on the chosen career path of '${career}' and the user's education level of '${educationLevel}', generate a list of 2-3 most important and immediate, real UPCOMING entrance exams or application deadlines in India.

- If education level is 'Completed Class 12' or similar, focus on UNDERGRADUATE entrance exams.
- If education level is 'Undergraduate', focus on POSTGRADUATE entrance exams (e.g., CAT, GATE).

**CRITICAL Instructions:**
1.  **Use Future Dates ONLY:** All event dates MUST be after the current date: ${currentDate}.
2.  **Recurring Events:** For major annual exams (like JEE, NEET, CAT, GATE), if the exact date for the next cycle is not yet announced or has already passed in the current year, you MUST estimate a realistic date for the **next year** based on historical patterns. Do not use past dates.
3.  **Date Format:** Format the date STRICTLY as 'YYYY-MM-DD'.
4.  **Relevance:** Only include events that are highly relevant to the specified career and education level.

CRITICAL: Your entire response must be ONLY a single JSON object. Do not include any text, explanation, or markdown formatting before or after the JSON object.
The JSON object must have a single key "events" which is an array of objects.
Each object in the array must have the following fields:
- "title": string (The name of the event)
- "date": string (in 'YYYY-MM-DD' format)
- "type": enum ('exam' or 'deadline')`;

            const result = await callWebhook('getTimelineEvents', { career, educationLevel, currentDate, promptToAi });
            const fetchedEvents = result.events.map((e: any, index: number) => ({ ...e, id: Date.now() + index, type: e.type as 'exam' | 'deadline' }));
            const sortedEvents = fetchedEvents.sort((a: TimelineEvent, b: TimelineEvent) => new Date(a.date).getTime() - new Date(b.date).getTime());
            setTimelineEvents(sortedEvents);
        } catch (error) {
            console.error("Failed to fetch timeline events:", error);
            toast({
                variant: "destructive",
                title: "Could not load timeline",
                description: "Failed to fetch relevant exam dates.",
            });
        } finally {
            setIsLoading(false);
        }
    }, [career, educationLevel, toast, setTimelineEvents]);
    
    useEffect(() => {
        // Fetch only if timelineEvents is null (meaning it hasn't been fetched for this session/chosen career)
        if (timelineEvents === null && !isLocked && career) {
            fetchEvents();
        }
    }, [timelineEvents, isLocked, career, fetchEvents]);

    const handleRefresh = () => {
        setTimelineEvents([]); // Clear existing events
        fetchEvents(); // Force re-fetch
        toast({
            title: "Refreshing timeline...",
            description: "Fetching the latest dates for you.",
        });
    };

    const handleAddEvent = () => {
        if (!newEventTitle || !newEventDate) {
            toast({
                variant: "destructive",
                title: "Missing fields",
                description: "Please provide both a title and a date.",
            });
            return;
        }
        const newEvent: TimelineEvent = {
            id: Date.now(),
            title: newEventTitle,
            date: newEventDate,
            type: 'custom',
        };
        const updatedEvents = [...(timelineEvents || []), newEvent].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        setTimelineEvents(updatedEvents);
        setNewEventTitle("");
        setNewEventDate("");
        toast({
            title: "Event Added",
            description: `'${newEvent.title}' has been added to your timeline.`
        });
    };
    
    const handleRemoveEvent = (eventId: number) => {
        const updatedEvents = (timelineEvents || []).filter(event => event.id !== eventId);
        setTimelineEvents(updatedEvents);
        toast({
            title: "Event Removed",
            description: `The event has been removed from your timeline.`
        });
    }

    const handleOpenEditDialog = (event: TimelineEvent) => {
        setEditingEvent(event);
        setEditEventTitle(event.title);
        setEditEventDate(event.date);
        setIsEditDialogOpen(true);
    };

    const handleUpdateEvent = () => {
        if (!editingEvent) return;

        const updatedEvents = (timelineEvents || []).map(event => 
            event.id === editingEvent.id 
            ? { ...event, title: editEventTitle, date: editEventDate } 
            : event
        ).sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        setTimelineEvents(updatedEvents);

        toast({
            title: "Event Updated",
            description: `'${editEventTitle}' has been updated.`
        });
        setIsEditDialogOpen(false);
        setEditingEvent(null);
    };

    const getEventStatus = (date: string): 'past' | 'soon' | 'future' => {
        try {
            const eventDate = parseISO(date);
            const now = new Date();
            now.setHours(0,0,0,0);
            
            if (isPast(eventDate) && format(eventDate, 'yyyy-MM-dd') !== format(now, 'yyyy-MM-dd')) {
                return 'past';
            }
            
            const daysUntil = differenceInDays(eventDate, now);
            if (daysUntil <= 30 && daysUntil >= 0) {
                return 'soon';
            }

            return 'future';
        } catch (e) {
            return 'future';
        }
    }
    
    const eventsToDisplay = timelineEvents || [];
    
    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <CalendarDays />
                        Timeline Tracker
                    </div>
                    <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" disabled={isLocked || isLoading} onClick={handleRefresh}>
                            <RefreshCw className={cn("w-5 h-5", isLoading && "animate-spin")} />
                        </Button>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button variant="ghost" size="icon" disabled={isLocked}>
                                    <PlusCircle className="w-5 h-5" />
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Add a Custom Event</DialogTitle>
                                    <DialogDescription>
                                        Add a new exam, application deadline, or any other important date to your personal timeline.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="event-title" className="text-right">
                                            Title
                                        </Label>
                                        <Input
                                            id="event-title"
                                            value={newEventTitle}
                                            onChange={(e) => setNewEventTitle(e.target.value)}
                                            className="col-span-3"
                                            placeholder="e.g. BITSAT Application"
                                        />
                                    </div>
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="event-date" className="text-right">
                                            Date
                                        </Label>
                                        <Input
                                            id="event-date"
                                            type="date"
                                            value={newEventDate}
                                            onChange={(e) => setNewEventDate(e.target.value)}
                                            className="col-span-3"
                                        />
                                    </div>
                                </div>
                                <DialogFooter>
                                    <DialogClose asChild>
                                      <Button type="button" onClick={handleAddEvent}>Add Event</Button>
                                    </DialogClose>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </CardTitle>
                <CardDescription>Key dates for your upcoming applications and exams.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {(isLoading && timelineEvents === null) ? (
                    <div className="flex justify-center items-center h-24">
                        <Loader2 className="animate-spin text-primary" />
                    </div>
                ) : eventsToDisplay.length > 0 ? (
                    eventsToDisplay.map((event, index) => {
                        const eventDate = parseISO(event.date);
                        const status = getEventStatus(event.date);

                        return(
                            <div key={event.id} className="group">
                                <div className="flex items-center">
                                    <div className={cn("text-center w-20 p-2 rounded-md", 
                                       status === 'past' && 'bg-destructive/10 text-destructive-foreground line-through',
                                       status === 'soon' && 'bg-yellow-400/20 text-yellow-700 dark:text-yellow-400',
                                       status === 'future' && 'bg-primary/20 text-primary',
                                    )}>
                                        <p className="font-bold text-sm uppercase">{format(eventDate, 'MMM')}</p>
                                        <p className="font-bold text-2xl">{format(eventDate, 'dd')}</p>
                                        <p className="font-bold text-xs">{format(eventDate, 'yyyy')}</p>
                                    </div>
                                    <p className={cn("ml-4 text-sm flex-grow", status === 'past' && 'line-through text-muted-foreground')}>
                                        {event.title}
                                    </p>
                                    <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="h-8 w-8 hover:bg-muted"
                                            onClick={() => handleOpenEditDialog(event)}
                                        >
                                            <Pencil className="h-4 w-4 text-muted-foreground" />
                                        </Button>
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="h-8 w-8 hover:bg-destructive/10"
                                            onClick={() => handleRemoveEvent(event.id)}
                                        >
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                    </div>
                                </div>
                                {index < eventsToDisplay.length - 1 && <Separator className="my-4" />}
                            </div>
                        )
                    })
                ) : (
                    <div className="text-center text-muted-foreground p-4">
                         {isLocked ? (
                            <>
                                <p>Nothing on your timeline yet.</p>
                                <p className="text-sm">
                                    <Button variant="link" asChild className="p-0"><Link href="/quiz">Take the assessment</Link></Button> to see relevant dates.
                                </p>
                            </>
                         ) : (
                            <p>No relevant dates found. Add a custom event!</p>
                         )}
                    </div>
                )}
            </CardContent>
             {/* Edit Event Dialog */}
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Event</DialogTitle>
                        <DialogDescription>
                            Update the details for your event.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="edit-event-title" className="text-right">
                                Title
                            </Label>
                            <Input
                                id="edit-event-title"
                                value={editEventTitle}
                                onChange={(e) => setEditEventTitle(e.target.value)}
                                className="col-span-3"
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="edit-event-date" className="text-right">
                                Date
                            </Label>
                            <Input
                                id="edit-event-date"
                                type="date"
                                value={editEventDate}
                                onChange={(e) => setEditEventDate(e.target.value)}
                                className="col-span-3"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="outline">Cancel</Button>
                        </DialogClose>
                        <Button type="button" onClick={handleUpdateEvent}>Save Changes</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
