from django.urls import path

from . import views

urlpatterns = [
    path("me/", views.SessionView.as_view()),
    path("login/", views.LoginView.as_view()),
    path("logout/", views.LogoutView.as_view()),
    path("password/", views.PasswordChangeView.as_view()),
    path("users/", views.UserListCreateView.as_view()),
    path("users/<int:pk>/", views.UserDetailView.as_view()),
    path("users/<int:pk>/reset-password/", views.UserResetPasswordView.as_view()),
]
