
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { useResultsStore } from "@/hooks/use-results-store";
import { quizQuestions, type QuizQuestion } from "@/lib/quiz-questions";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { callWebhook } from "@/lib/webhook-caller";


const createSchema = (questions: QuizQuestion[]) => {
  const schemaObject = questions.reduce((acc, q) => {
    if (q.type === 'radio' || q.type === 'text') {
      acc[q.id] = z.string({ required_error: "Please fill out this field." }).min(1, "This field is required.");
    } else if (q.type === 'number') {
        acc[q.id] = z.string().refine(val => !isNaN(Number(val)) && Number(val) > 0, {
          message: "Please enter a valid number.",
        });
    } else if (q.type === 'checkbox') {
      acc[q.id] = z.array(z.string()).min(1, "Please select at least one skill.").max(3, "You can only select up to 3 skills.");
    }
    return acc;
  }, {} as Record<string, z.ZodType<any, any>>);
  return z.object(schemaObject);
};

const formSchema = createSchema(quizQuestions);

type QuizFormValues = z.infer<typeof formSchema>;

export function QuizForm() {
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();
  const { setQuizAnswers, setCareerSuggestions, addActivity } = useResultsStore();
  const { toast } = useToast();

  const form = useForm<QuizFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      gender: '',
      age: '',
      educationLevel: '',
      location: '',
      marks: '',
      interest: '',
      aptitude: '',
      skills: [],
      personality: ''
    },
  });

  const progress = ((currentStep + 1) / quizQuestions.length) * 100;
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === quizQuestions.length - 1;

  async function handleNext() {
    const questionId = quizQuestions[currentStep].id as keyof QuizFormValues;
    const isValid = await form.trigger(questionId);
    if (isValid) {
      setCurrentStep((prev) => prev + 1);
    }
  }

  function handlePrevious() {
    setCurrentStep((prev) => prev - 1);
  }

  async function onSubmit(data: QuizFormValues) {
    setIsSubmitting(true);
    setQuizAnswers(data);
    addActivity({ description: "Took the career assessment", icon: 'FileText' });

    const promptToAi = `You are an expert career counselor for students in India.
Based on the following quiz results, suggest the top 5 most suitable career paths relevant to the Indian job market.

For each suggestion, provide a suitability score from 0-100 indicating the strength of the match, and a concise one-sentence description.

User Profile:
Gender: ${data.gender}
Age: ${data.age}
Education Level: ${data.educationLevel}
Location: ${data.location}
12th Grade Marks: ${data.marks}%

Quiz Results:
Interest: ${data.interest}
Aptitude: ${data.aptitude}
Skills: ${data.skills.map(s => `\n- ${s}`).join('')}
Personality: ${data.personality}

CRITICAL: Your entire response must be ONLY a single JSON object. Do not include any text, explanation, or markdown formatting before or after the JSON object.
The JSON object must have a single key "suggestions" which is an array of objects.
Each object in the array must have the following fields:
- "career": string (The name of the suggested career)
- "description": string (A brief, one-sentence description of the career)
- "suitabilityScore": number (A score from 0-100 indicating the match strength)
`;

    try {
      const suggestions = await callWebhook('personalizedCareerSuggestions', { ...data, promptToAi });
      
      if (suggestions && suggestions.suggestions && suggestions.suggestions.length > 0) {
        setCareerSuggestions({suggestions: suggestions.suggestions, promptToAi: promptToAi});
        router.push("/results");
      } else {
        throw new Error("Webhook did not return valid career suggestions.");
      }
    } catch (error) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "An error occurred",
        description: "Failed to get career suggestions. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const currentQuestion = quizQuestions[currentStep];

  if (isSubmitting) {
    return (
        <div className="text-center space-y-4 flex flex-col items-center justify-center h-48">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="font-semibold text-lg">Getting your career suggestions...</p>
            <p className="text-sm text-muted-foreground">Please wait a moment.</p>
        </div>
    );
  }

  return (
    <div className="space-y-8">
      <Progress value={progress} className="w-full" />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            control={form.control}
            name={currentQuestion.id as keyof QuizFormValues}
            key={currentQuestion.id}
            render={({ field }) => (
              <FormItem className="space-y-4">
                <FormLabel className="text-xl font-semibold">{currentQuestion.question}</FormLabel>
                <FormControl>
                  {currentQuestion.type === 'radio' ? (
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value as string}
                      className="space-y-2"
                    >
                      {currentQuestion.options!.map((option) => {
                        const inputId = `${currentQuestion.id}-${option.replace(/\s+/g, '-')}`;
                        return (
                          <div key={option} className="flex items-center">
                            <RadioGroupItem value={option} id={inputId} />
                            <Label htmlFor={inputId} className="ml-3 block w-full cursor-pointer rounded-md border p-4 font-normal transition-all hover:bg-accent/50 has-[:checked]:bg-accent has-[:checked]:text-accent-foreground">{option}</Label>
                          </div>
                        )
                      })}
                    </RadioGroup>
                  ) : currentQuestion.type === 'checkbox' ? (
                    <div className="space-y-2">
                      {(currentQuestion.options || []).map((option) => {
                        const inputId = `${currentQuestion.id}-${option.replace(/\s+/g, '-')}`;
                        const skillsValue = (form.watch('skills') as string[]) || [];
                        const skillsCount = skillsValue.length;
                        return (
                          <div key={option} className="flex items-center">
                            <Checkbox
                              id={inputId}
                              checked={skillsValue.includes(option)}
                              disabled={skillsCount >= 3 && !skillsValue.includes(option)}
                              onCheckedChange={(checked) => {
                                const currentValue = skillsValue;
                                if (checked) {
                                    if (currentValue.length < 3) {
                                        field.onChange([...currentValue, option]);
                                    }
                                } else {
                                    field.onChange(currentValue.filter(value => value !== option));
                                }
                              }}
                            />
                            <Label htmlFor={inputId} className="ml-3 block w-full cursor-pointer rounded-md border p-4 font-normal transition-all hover:bg-accent/50 has-[:checked]:bg-accent has-[:checked]:text-accent-foreground">{option}</Label>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <Input
                      type={currentQuestion.type}
                      placeholder={currentQuestion.placeholder}
                      value={field.value as string || ''}
                      onChange={field.onChange}
                    />
                  )}
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex justify-between">
            <Button type="button" variant="outline" onClick={handlePrevious} disabled={isFirstStep}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Previous
            </Button>
            {isLastStep ? (
              <Button type="submit">
                Get Results
              </Button>
            ) : (
              <Button type="button" onClick={handleNext}>
                Next <ArrowRight className="ml-2 h-4" />
              </Button>
            )}
          </div>
        </form>
      </Form>
    </div>
  );
}
