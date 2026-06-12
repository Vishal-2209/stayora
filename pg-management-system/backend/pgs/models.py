from django.db import models

class PG(models.Model):
    name = models.CharField(max_length=255)
    address = models.TextField()
    capacity = models.PositiveIntegerField()

    def __str__(self):
        return self.name

class Room(models.Model):
    pg = models.ForeignKey(PG, on_delete=models.CASCADE, related_name='rooms')
    room_number = models.CharField(max_length=50)
    floor = models.IntegerField()
    capacity = models.PositiveIntegerField()

    class Meta:
        unique_together = ('pg', 'room_number')

    def __str__(self):
        return f"{self.pg.name} - Room {self.room_number}"
