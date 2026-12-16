"use client";

import { useState, useEffect } from "react";
import { useAllClientPlans } from "@/hooks/api/useClientPlans";
import {
  useDeleteClientPlan,
  useReactivateClientPlan,
  useReorderClientPlans,
} from "@/hooks/api/useClientPlans";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { ClientPlan } from "@/types/plans";
import { Button } from "@/components/ui/button";
import {
  Shield,
  Users,
  Phone,
  BookOpen,
  Cog,
  FileText,
  Loader2,
  Clock,
  RotateCcw,
  Archive,
  Infinity,
} from "lucide-react";
import {
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { EditClientPlanDialog } from "./EditClientPlanDialog";
import { SortablePlanCard } from "./SortablePlanCard";

export function ClientPlansList() {
  const { data: allPlans, isLoading, refetch } = useAllClientPlans();
  const deletePlanMutation = useDeleteClientPlan();
  const reactivatePlanMutation = useReactivateClientPlan();
  const reorderPlansMutation = useReorderClientPlans();
  const { success, error: showError } = useToastContext();
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [reactivatingPlanId, setReactivatingPlanId] = useState<string | null>(
    null
  );
  const [editingPlan, setEditingPlan] = useState<ClientPlan | null>(null);

  // Local state for optimistic drag and drop updates
  const [items, setItems] = useState<ClientPlan[]>([]);
  const [archivedItems, setArchivedItems] = useState<ClientPlan[]>([]);

  // Sync local state with fetched data
  useEffect(() => {
    if (allPlans) {
      setItems(allPlans.filter(p => p.active));
      setArchivedItems(allPlans.filter(p => !p.active));
    }
  }, [allPlans]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      const oldIndex = items.findIndex((item) => item._id === active.id);
      const newIndex = items.findIndex((item) => item._id === over?.id);

      // Optimistic update
      const newItems = arrayMove(items, oldIndex, newIndex);
      setItems(newItems);

      // API Call
      const updates = newItems.map((p, index) => ({
        id: p._id,
        order: index
      }));

      try {
        await reorderPlansMutation.mutateAsync(updates);
      } catch (err) {
        showError("Failed to save new order");
        // Revert on failure
        if (allPlans) {
          setItems(allPlans.filter(p => p.active));
        }
      }
    }
  };

  const handleDeletePlan = async (planId: string, planName: string) => {
    if (
      !confirm(
        `Are you sure you want to archive "${planName}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setDeletingPlanId(planId);
      await deletePlanMutation.mutateAsync(planId);
      success("Client plan archived successfully");
      refetch();
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to archive client plan");
      showError(errorMessage);
    } finally {
      setDeletingPlanId(null);
    }
  };

  const handleReactivatePlan = async (planId: string, planName: string) => {
    if (
      !confirm(
        `Are you sure you want to reactivate "${planName}"? This will make it available for new subscriptions.`
      )
    ) {
      return;
    }

    try {
      setReactivatingPlanId(planId);
      await reactivatePlanMutation.mutateAsync(planId);
      success("Client plan reactivated successfully");
      refetch();
    } catch (err: any) {
      const errorMessage = handleApiError(
        err,
        "Failed to reactivate client plan"
      );
      showError(errorMessage);
    } finally {
      setReactivatingPlanId(null);
    }
  };

  const formatPrice = (plan: ClientPlan) => {
    if (!plan.prices || plan.prices.length === 0) {
      return "No pricing";
    }

    const monthlyPrice = plan.prices.find((p) => p.interval === "month");
    if (monthlyPrice) {
      return `$${(monthlyPrice.amount / 100).toFixed(0)}/month`;
    }

    return "No pricing";
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-gray-600" />
          <span className="text-gray-600">Loading client plans...</span>
        </div>
      </div>
    );
  }

  if (!allPlans || allPlans.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 bg-gradient-to-br from-primary-50 to-primary-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Shield className="h-8 w-8 text-primary-600" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          No Client Plans Yet
        </h3>
        <p className="text-gray-600 max-w-md mx-auto">
          Create your first client plan to start offering subscriptions to your
          clients.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Active Plans Section */}
      {items.length > 0 && (
        <DndContext 
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Active Plans
            </h3>
            <SortableContext 
              items={items.map(p => p._id)}
              strategy={rectSortingStrategy}
            >
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {items.map((plan) => (
                  <SortablePlanCard
                    key={plan._id}
                    plan={plan}
                    onDelete={handleDeletePlan}
                    isDeleting={deletingPlanId === plan._id}
                    onEdit={setEditingPlan}
                  />
                ))}
              </div>
            </SortableContext>
          </div>
        </DndContext>
      )}

      {/* Archived Plans Section */}
      {archivedItems.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-gray-600 mb-4">
            Archived Plans
          </h3>
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Plan Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Price
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Voice Agents
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Phone Numbers
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Knowledge Bases
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Functions
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Files
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Monthly Minutes
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {archivedItems.map((plan) => (
                    <tr key={plan._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-8 h-8 bg-gradient-to-br from-gray-400 to-gray-500 rounded-lg flex items-center justify-center mr-3">
                            <Shield className="h-4 w-4 text-white" />
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {plan.name}
                            </div>
                            <div className="text-sm text-gray-500">
                              {plan.description}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatPrice(plan)}
                        {plan.trial_days > 0 && (
                          <div className="text-xs text-gray-500">
                            {plan.trial_days} days trial
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {plan.limits.voice_agents === -1 ? <Infinity className="h-4 w-4 text-primary-500" /> : plan.limits.voice_agents}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {plan.limits.phone_numbers === -1 ? <Infinity className="h-4 w-4 text-primary-500" /> : plan.limits.phone_numbers}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {plan.limits.knowledge_bases === -1 ? <Infinity className="h-4 w-4 text-primary-500" /> : plan.limits.knowledge_bases}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {plan.limits.functions === -1 ? <Infinity className="h-4 w-4 text-primary-500" /> : plan.limits.functions}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {plan.limits.files === -1 ? <Infinity className="h-4 w-4 text-primary-500" /> : plan.limits.files}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {plan.limits.monthly_minutes === -1 ? <Infinity className="h-4 w-4 text-primary-500" /> : plan.limits.monthly_minutes}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(plan.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 hover:bg-primary-50 hover:text-primary-600"
                            onClick={() =>
                              handleReactivatePlan(plan._id, plan.name)
                            }
                            disabled={reactivatingPlanId === plan._id}
                            title="Reactivate Plan"
                          >
                            {reactivatingPlanId === plan._id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <RotateCcw className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 hover:bg-gray-100 hover:text-gray-600"
                            onClick={() => setEditingPlan(plan)}
                            title="Assign to Clients"
                          >
                            <Users className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Edit Plan Dialog */}
      {editingPlan && (
        <EditClientPlanDialog
          plan={editingPlan}
          open={!!editingPlan}
          onOpenChange={(open) => {
            if (!open) setEditingPlan(null);
          }}
        />
      )}
    </div>
  );
}


