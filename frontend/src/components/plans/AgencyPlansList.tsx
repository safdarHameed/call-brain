"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useAllAgencyPlans,
  useDeleteAgencyPlan,
  useReactivateAgencyPlan,
  useReorderAgencyPlans,
} from "@/hooks/api/useAgencyPlans";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { AgencyPlan } from "@/types/plans";
import { formatDistanceToNow } from "date-fns";
import {
  Shield,
  Users,
  DollarSign,
  MoreVertical,
  Loader2,
  Star,
  Clock,
  Archive,
  RotateCcw,
} from "lucide-react";
import { EditAgencyPlanDialog } from "./EditAgencyPlanDialog";
import { SortableAgencyPlanCard } from "./SortableAgencyPlanCard";

export function AgencyPlansList() {
  const { data: allPlansData, isLoading, error, refetch } = useAllAgencyPlans();
  const deletePlanMutation = useDeleteAgencyPlan();
  const reactivatePlanMutation = useReactivateAgencyPlan();
  const reorderPlansMutation = useReorderAgencyPlans();
  const { success, error: showError } = useToastContext();
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [reactivatingPlanId, setReactivatingPlanId] = useState<string | null>(
    null
  );
  const [editingPlan, setEditingPlan] = useState<AgencyPlan | null>(null);

  // Local state for optimistic drag and drop updates
  const [items, setItems] = useState<AgencyPlan[]>([]);
  const [archivedItems, setArchivedItems] = useState<AgencyPlan[]>([]);

  // Sync local state with fetched data
  useEffect(() => {
    if (allPlansData) {
      setItems(allPlansData.filter(p => p.active));
      setArchivedItems(allPlansData.filter(p => !p.active));
    }
  }, [allPlansData]);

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
        if (allPlansData) {
          setItems(allPlansData.filter(p => p.active));
        }
      }
    }
  };

  const handleDeletePlan = async (plan: AgencyPlan) => {
    if (
      window.confirm(
        `Are you sure you want to archive the "${plan.name}" plan? This action cannot be undone.`
      )
    ) {
      try {
        setDeletingPlanId(plan._id);
        await deletePlanMutation.mutateAsync(plan._id);
        success(`Plan "${plan.name}" archived successfully`);
        refetch();
      } catch (err: any) {
        const errorMessage = handleApiError(err, "Failed to archive plan");
        showError(errorMessage);
      } finally {
        setDeletingPlanId(null);
      }
    }
  };

  const handleReactivatePlan = async (plan: AgencyPlan) => {
    if (
      window.confirm(
        `Are you sure you want to reactivate the "${plan.name}" plan? This will make it available for new subscriptions.`
      )
    ) {
      try {
        setReactivatingPlanId(plan._id);
        await reactivatePlanMutation.mutateAsync(plan._id);
        success(`Plan "${plan.name}" reactivated successfully`);
        refetch();
      } catch (err: any) {
        const errorMessage = handleApiError(err, "Failed to reactivate plan");
        showError(errorMessage);
      } finally {
        setReactivatingPlanId(null);
      }
    }
  };

  const formatPrice = (amountInCents?: number) => {
    if (!amountInCents) return "Price not set";
    return `$${(amountInCents / 100).toFixed(2)}`;
  };

  const getMainPrice = (plan: AgencyPlan) => {
    if (!plan.prices || plan.prices.length === 0) {
      return "Price not configured";
    }

    const monthlyPrice = plan.prices.find((p) => p.interval === "month");
    if (monthlyPrice) {
      return `${formatPrice(monthlyPrice.amount)}/month`;
    }

    return "Price not configured";
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-gray-600">Loading agency plans...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="text-red-500 mb-2">Failed to load agency plans</div>
          <p className="text-gray-600 text-sm">
            Please try refreshing the page
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!allPlansData || allPlansData.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16">
          <div className="flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
            <Shield className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No agency plans yet
          </h3>
          <p className="text-gray-600 text-center mb-6 max-w-md">
            Create your first agency plan to start offering subscription
            services to agencies. Plans define pricing, limits, and trial
            periods.
          </p>
        </CardContent>
      </Card>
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
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {items.map((plan) => (
                  <SortableAgencyPlanCard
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
                      Max Clients
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Trial Days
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
                              {plan.is_default && (
                                <Star className="h-3 w-3 text-yellow-500 fill-current ml-1" />
                              )}
                            </div>
                            <div className="text-sm text-gray-500">
                              {plan.description}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {getMainPrice(plan)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {plan.limits?.max_clients === -1 ? "Unlimited" : (plan.limits?.max_clients || 0)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {plan.trial_days} day{plan.trial_days !== 1 ? "s" : ""}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDistanceToNow(new Date(plan.createdAt), {
                          addSuffix: true,
                        })}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 hover:bg-primary-50 hover:text-primary-600"
                            onClick={() => handleReactivatePlan(plan)}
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
                            title="Assign to Agencies"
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
        <EditAgencyPlanDialog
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
